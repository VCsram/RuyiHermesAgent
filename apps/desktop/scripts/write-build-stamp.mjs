"use strict"

/**
 * Writes apps/desktop/build/install-stamp.json with the git ref the desktop
 * .exe should pin to at first-launch bootstrap time.  This file ships inside
 * the packaged app via electron-builder's extraResources entry and is read
 * by electron/main.ts to drive the install.ps1 stage bootstrap flow.
 *
 * Schema (subject to bump via STAMP_SCHEMA_VERSION):
 *   {
 *     "schemaVersion": 1,
 *     "commit":        "<40-char SHA>",
 *     "branch":        "<branch name>",
 *     "builtAt":       "<ISO 8601 UTC timestamp>",
 *     "dirty":         true|false,
 *     "source":        "ci" | "local" | "upstream-main"
 *   }
 *
 * Source preference order:
 *   1. CI env vars ($GITHUB_SHA / $GITHUB_REF_NAME) -- avoid edge cases with
 *      shallow clones, detached HEADs, etc. in CI.
 *   2. Local `git rev-parse` against the parent repo (../..).
 *
 * Packaged apps always clone the agent from
 * github.com/NousResearch/hermes-agent.  Fork / dirty / unpushed local HEADs
 * are rewritten to upstream `main` tip so first-launch bootstrap does not
 * 404 when fetching install.ps1 or the agent zip. Desktop UI customizations
 * already ship inside the Electron bundle.
 *
 * Dev / out-of-repo builds without git produce an explicit error rather than
 * silently writing an unstamped manifest -- the packaged app refuses to
 * bootstrap without a stamp.
 */

import { mkdirSync, writeFileSync } from "fs"
import { resolve, join, relative } from "path"
import { execSync } from "child_process"
import https from "https"

const STAMP_SCHEMA_VERSION = 1
const UPSTREAM_REPO = "NousResearch/hermes-agent"
const UPSTREAM_HTTPS = `https://github.com/${UPSTREAM_REPO}.git`

const DESKTOP_ROOT = resolve(import.meta.dirname, "..")
const REPO_ROOT = resolve(DESKTOP_ROOT, "..", "..")
const OUT_DIR = join(DESKTOP_ROOT, "build")
const OUT_FILE = join(OUT_DIR, "install-stamp.json")

function tryExec(cmd, opts) {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], ...opts }).trim()
  } catch {
    return null
  }
}

function fromCI() {
  const sha = process.env.GITHUB_SHA
  if (!sha) return null
  const branch = process.env.GITHUB_REF_NAME || process.env.GITHUB_HEAD_REF || null
  return {
    commit: sha,
    branch: branch,
    dirty: false, // CI builds from a checkout-of-ref by definition
    source: "ci"
  }
}

function fromLocalGit() {
  const sha = tryExec("git rev-parse HEAD", { cwd: REPO_ROOT })
  if (!sha) return null
  const branch = tryExec("git rev-parse --abbrev-ref HEAD", { cwd: REPO_ROOT })
  // `git status --porcelain -uno` is empty iff tracked files match HEAD.
  // We exclude untracked files (-uno) intentionally: a developer who's
  // checked out an installer scratch dir alongside the repo shouldn't
  // poison every local build with a [DIRTY] stamp.  We DO care about
  // tracked-but-modified files because those mean the .exe content
  // differs from the commit being pinned.
  const status = tryExec("git status --porcelain -uno", { cwd: REPO_ROOT })
  const dirty = status !== null && status.length > 0
  return {
    commit: sha,
    branch: branch === "HEAD" ? null : branch, // detached HEAD -> null
    dirty: dirty,
    source: "local"
  }
}

function remotesPointAtUpstream() {
  const remotes = tryExec("git remote -v", { cwd: REPO_ROOT }) || ""
  return /github\.com[:/]NousResearch\/hermes-agent(?:\.git)?/i.test(remotes)
}

// Last-known tip used only when both git ls-remote and the GitHub API fail
// (common on restricted networks). Prefer live resolution whenever possible.
const UPSTREAM_MAIN_FALLBACK_SHA = "b663d50a6a0101d5214112b24ffe20924af32beb"

function httpsJson(url) {
  return new Promise(resolvePromise => {
    const req = https.request(
      url,
      {
        method: "GET",
        timeout: 20000,
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "hermes-desktop-write-build-stamp"
        }
      },
      res => {
        let body = ""
        res.setEncoding("utf8")
        res.on("data", chunk => {
          body += chunk
        })
        res.on("end", () => {
          if (res.statusCode !== 200) {
            resolvePromise(null)
            return
          }
          try {
            resolvePromise(JSON.parse(body))
          } catch {
            resolvePromise(null)
          }
        })
      }
    )
    req.on("error", () => resolvePromise(null))
    req.on("timeout", () => {
      req.destroy()
      resolvePromise(null)
    })
    req.end()
  })
}

function httpsHeadOk(url) {
  return new Promise(resolvePromise => {
    const req = https.request(url, { method: "HEAD", timeout: 15000 }, res => {
      res.resume()
      resolvePromise(res.statusCode === 200)
    })
    req.on("error", () => resolvePromise(false))
    req.on("timeout", () => {
      req.destroy()
      resolvePromise(false)
    })
    req.end()
  })
}

async function upstreamMainPin() {
  // Prefer GitHub REST API — git ls-remote over HTTPS often resets on
  // restricted networks while api.github.com still works.
  const api = await httpsJson(`https://api.github.com/repos/${UPSTREAM_REPO}/commits/main`)
  if (api && typeof api.sha === "string" && /^[0-9a-f]{40}$/i.test(api.sha)) {
    return {
      commit: api.sha,
      branch: "main",
      dirty: false,
      source: "upstream-main"
    }
  }

  const out = tryExec(`git ls-remote ${UPSTREAM_HTTPS} refs/heads/main`)
  if (out) {
    const sha = out.split(/\s+/)[0]
    if (sha && /^[0-9a-f]{40}$/i.test(sha)) {
      return {
        commit: sha,
        branch: "main",
        dirty: false,
        source: "upstream-main"
      }
    }
  }

  console.warn(
    "[write-build-stamp] WARNING: could not resolve live upstream main tip; " +
      "using baked-in fallback " +
      UPSTREAM_MAIN_FALLBACK_SHA.slice(0, 12)
  )
  return {
    commit: UPSTREAM_MAIN_FALLBACK_SHA,
    branch: "main",
    dirty: false,
    source: "upstream-main-fallback"
  }
}

function commitReachableOnUpstream(commit) {
  return httpsHeadOk(`https://raw.githubusercontent.com/${UPSTREAM_REPO}/${commit}/scripts/install.ps1`)
}

async function resolveStamp() {
  let stamp = fromCI() || fromLocalGit()
  if (!stamp || !stamp.commit) {
    return null
  }

  // Official Nous CI / checkout: keep the exact SHA.
  if (stamp.source === "ci" && remotesPointAtUpstream()) {
    return stamp
  }

  // Forks, dirty trees, and unpushed commits are not fetchable from
  // NousResearch/hermes-agent — rewrite the pin so bootstrap can download
  // install.ps1 and clone the agent zip.
  const needsRewrite = stamp.dirty || stamp.source === "local" || !remotesPointAtUpstream()
  if (!needsRewrite) {
    return stamp
  }

  const reachable = await commitReachableOnUpstream(stamp.commit)
  if (reachable && remotesPointAtUpstream() && !stamp.dirty) {
    return stamp
  }

  const upstream = await upstreamMainPin()
  if (!upstream) {
    console.warn(
      "[write-build-stamp] WARNING: local/fork commit may be unfetchable on GitHub, " +
        "and upstream main tip could not be resolved. Bootstrap may 404 at first launch."
    )
    return stamp
  }

  console.warn(
    "[write-build-stamp] WARNING: pinning bootstrap to upstream main instead of local HEAD.\n" +
      "  local HEAD: " +
      stamp.commit.slice(0, 12) +
      (stamp.dirty ? " [DIRTY]" : "") +
      " (source=" +
      stamp.source +
      ")\n" +
      "  upstream main: " +
      upstream.commit.slice(0, 12) +
      " — agent runtime is cloned from NousResearch/hermes-agent;\n" +
      "  desktop UI customizations already ship inside the Electron bundle."
  )
  return upstream
}

async function main() {
  const stamp = await resolveStamp()
  if (!stamp || !stamp.commit) {
    console.error(
      "[write-build-stamp] ERROR: could not determine git commit.\n" +
        "  - $GITHUB_SHA not set\n" +
        "  - `git rev-parse HEAD` failed at " +
        REPO_ROOT +
        "\n" +
        "Packaged builds require a git ref to pin first-launch install.ps1\n" +
        "against. Run from a git checkout or set $GITHUB_SHA explicitly."
    )
    process.exit(1)
  }

  if (stamp.dirty) {
    console.warn(
      "[write-build-stamp] WARNING: working tree is dirty.\n" +
        "  Pinning to " +
        stamp.commit.slice(0, 12) +
        " but the packaged code may differ from that commit.\n" +
        "  Commit your changes before publishing this build."
    )
  }

  const payload = {
    schemaVersion: STAMP_SCHEMA_VERSION,
    commit: stamp.commit,
    branch: stamp.branch,
    builtAt: new Date().toISOString(),
    dirty: stamp.dirty,
    source: stamp.source
  }

  mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2) + "\n", "utf8")
  console.log(
    "[write-build-stamp] wrote " +
      relative(REPO_ROOT, OUT_FILE) +
      " -> " +
      stamp.commit.slice(0, 12) +
      (stamp.branch ? " (" + stamp.branch + ")" : "") +
      (stamp.dirty ? " [DIRTY]" : "") +
      (stamp.source ? " [" + stamp.source + "]" : "")
  )
}

main().catch(err => {
  console.error("[write-build-stamp] ERROR:", err)
  process.exit(1)
})
