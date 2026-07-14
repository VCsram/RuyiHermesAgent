import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Leva, useControls } from 'leva';
import { useEffect, useState } from 'react';
const assetPath = (path) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
/** WE 包抽出的静态壁纸静帧。 */
const WALLPAPER_IMAGE = assetPath('wallpaper/1920844561/wallpaper.jpg');
export function Backdrop() {
    const [controlsOpen, setControlsOpen] = useState(false);
    useEffect(() => {
        if (!import.meta.env.DEV) {
            return;
        }
        const onKeyDown = (event) => {
            const target = event.target;
            const editing = target?.isContentEditable ||
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement;
            if (editing || event.repeat || event.altKey || event.ctrlKey || event.metaKey) {
                return;
            }
            if (event.shiftKey && event.code === 'KeyY') {
                setControlsOpen(open => !open);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
    const shape = useControls('UI / Shape', { radiusScalar: { value: 0.2, min: 0, max: 2, step: 0.1, label: 'radius scalar' } }, { collapsed: true });
    useEffect(() => {
        document.documentElement.style.setProperty('--radius-scalar', String(shape.radiusScalar));
    }, [shape.radiusScalar]);
    const wallpaper = useControls('Backdrop / Wallpaper', {
        enabled: { value: true, label: 'on' },
        opacity: { value: 1, min: 0, max: 1, step: 0.01 },
        position: {
            value: 'center',
            options: ['top left', 'top right', 'bottom left', 'bottom right', 'center', 'top', 'bottom', 'left', 'right'],
            label: 'position'
        },
        scrim: { value: 0.55, min: 0, max: 0.92, step: 0.01, label: 'scrim' }
    }, { collapsed: true });
    return (_jsxs(_Fragment, { children: [_jsx(Leva, { collapsed: true, hidden: !import.meta.env.DEV || !controlsOpen, titleBar: { title: 'backdrop', drag: true } }), wallpaper.enabled && (_jsxs("div", { "aria-hidden": true, className: "pointer-events-none absolute inset-0 z-0 overflow-hidden", children: [_jsx("img", { alt: "", className: "absolute inset-0 size-full object-cover", fetchPriority: "low", src: WALLPAPER_IMAGE, style: {
                            opacity: wallpaper.opacity,
                            objectPosition: wallpaper.position
                        } }), _jsx("div", { className: "absolute inset-0", style: {
                            background: `color-mix(in srgb, var(--ui-bg-chrome) ${Math.round(wallpaper.scrim * 100)}%, transparent)`
                        } })] }))] }));
}
