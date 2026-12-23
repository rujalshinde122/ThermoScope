import { useRef, useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  materials,
  defaultPlate,
  ranges,
  validate,
  type Settings,
} from "./family";
type Key = keyof Omit<Settings, "material">;
const items: [Key, string][] = [
  ["width", "Width · mm"],
  ["height", "Height · mm"],
  ["thickness", "Thickness · mm"],
  ["edge", "Fixed edges · °C"],
  ["preheat", "Initial centre rise · K"],
  ["x", "A · X (% width)"],
  ["y", "Y (% height)"],
];
export function Setup({
  plate,
  close,
  apply,
}: {
  plate: Settings;
  close: () => void;
  apply: (p: Settings) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [p, set] = useState(plate);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  const [k, rho, cp] = materials[p.material];
  return (
    <dialog ref={dialog} onCancel={close} aria-label="Plate configuration">
      <form
        className="guide"
        onSubmit={(e) => {
          e.preventDefault();
          validate(p, 10);
          apply(p);
        }}
      >
        <div className="row">
          <h2>Configure plate</h2>
          <button type="button" onClick={close}>
            <X />
            Close
          </button>
        </div>
        <p>Rectangular plate · insulated faces · 30 s</p>
        <label>
          Material preset
          <select
            value={p.material}
            onChange={(e) =>
              set({ ...p, material: e.target.value as Settings["material"] })
            }
          >
            {Object.keys(materials).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <p>
          Illustrative properties · {k} W/(m·K) · {rho} kg/m³ · {cp} J/(kg·K)
        </p>
        <div className="fields">
          {items.map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                required
                min={ranges[key][0]}
                max={ranges[key][1]}
                step="any"
                value={Number.isFinite(p[key]) ? p[key] : ""}
                onChange={(e) => set({ ...p, [key]: e.target.valueAsNumber })}
              />
              <small>{ranges[key].join(" – ")}</small>
            </label>
          ))}
        </div>
        <p>
          Preheat adds a smooth sine profile above the edge temperature. B
          reflects A horizontally. The 12 mm Gaussian heater is fixed during
          each run.
        </p>
        <div className="row">
          <button type="button" onClick={() => set(defaultPlate)}>
            Reset to Plate 01
          </button>
          <button className="primary">Apply case</button>
        </div>
      </form>
    </dialog>
  );
}
