# 工作区规则

## 生成物输出目录

- **所有用户要求「生成 / 导出 / 保存 / 写入」的新文件**（代码、文档、图片、数据、脚本输出等），默认写入 **`output/`** 目录。
- 环境变量 **`HERMES_OUTPUT_DIR`** 指向该目录的绝对路径；在 `terminal` 中优先使用：
  - 相对路径：`output/文件名`
  - 或绝对路径：`$env:HERMES_OUTPUT_DIR\文件名`（PowerShell）
- 使用 `write_file`、`patch` 时，路径以 `output/` 开头，除非用户明确指定其他位置。
- 使用 `terminal` 生成文件时，命令里的输出路径应指向 `output/` 或 `$env:HERMES_OUTPUT_DIR`。
- **不要**把生成物散落到工作区根目录或 `workspace/`（那是 Hermes 运行时数据，不是项目产出）。
- 若用户指定了具体路径，以用户指定为准。

## 工作区

- 读取、修改现有项目代码时，在工作区根目录（`terminal.cwd`）内操作。
- 生成的新产物与现有源码分离，统一落在 `output/`。
