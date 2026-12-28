/* Switch from Uiverse.io by alexruix ("lazy-dragon-53"), MIT licence. Changed: our colours, size and a visible focus ring. */
import './Switch.css';
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <label className="uv-row"><span>{label}</span><span className="uv-switch"><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /><span className="uv-slider" /></span></label>;
}
