"use client";

import { Plus, Trash2 } from "lucide-react";
import { Field, fieldAria } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uid, type EditorValues, type SetValues } from "./editor-types";
import { KEYCAP_SPEC_FIELDS, SWITCH_SPEC_FIELDS, type SpecField } from "./specs-config";

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

export function SpecsTab({
  values,
  set,
  errors,
}: {
  values: EditorValues;
  set: SetValues;
  errors: Record<string, string>;
}) {
  const setSpec = (key: string, v: string) =>
    set((prev) => ({ specFields: { ...prev.specFields, [key]: v } }));

  return (
    <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
      <div>
        <h2 className="text-base">Technical specs</h2>
        <p className="text-sm text-slate">Empty fields are hidden on the product page.</p>
      </div>

      {values.type === "SWITCH" && (
        <>
          <Field
            id="switchType"
            label="Switch type"
            required
            error={errors.switchType}
            hint="Used by the catalog filters."
          >
            <select
              {...fieldAria("switchType", errors.switchType, true)}
              value={values.switchType ?? ""}
              className={`${selectCls} sm:max-w-xs`}
              onChange={(e) =>
                set({ switchType: (e.target.value || null) as EditorValues["switchType"] })
              }
            >
              <option value="">Choose…</option>
              <option value="LINEAR">Linear</option>
              <option value="TACTILE">Tactile</option>
              <option value="CLICKY">Clicky</option>
            </select>
          </Field>
          <SpecGrid
            fields={SWITCH_SPEC_FIELDS}
            values={values.specFields}
            errors={errors}
            onChange={setSpec}
          />
        </>
      )}

      {values.type === "KEYCAP" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="keycapProfile"
              label="Profile"
              required
              error={errors.keycapProfile}
              hint="Used by the catalog filters."
            >
              <select
                {...fieldAria("keycapProfile", errors.keycapProfile, true)}
                value={values.keycapProfile ?? ""}
                className={selectCls}
                onChange={(e) =>
                  set({ keycapProfile: (e.target.value || null) as EditorValues["keycapProfile"] })
                }
              >
                <option value="">Choose…</option>
                <option value="CHERRY">Cherry</option>
                <option value="MOA">MOA</option>
                <option value="XDA">XDA</option>
                <option value="OEM">OEM</option>
              </select>
            </Field>
            <Field
              id="keycapMaterial"
              label="Material"
              required
              error={errors.keycapMaterial}
              hint="Used by the catalog filters."
            >
              <select
                {...fieldAria("keycapMaterial", errors.keycapMaterial, true)}
                value={values.keycapMaterial ?? ""}
                className={selectCls}
                onChange={(e) =>
                  set({
                    keycapMaterial: (e.target.value || null) as EditorValues["keycapMaterial"],
                  })
                }
              >
                <option value="">Choose…</option>
                <option value="PBT">PBT</option>
                <option value="ABS">ABS</option>
              </select>
            </Field>
          </div>
          <SpecGrid
            fields={KEYCAP_SPEC_FIELDS}
            values={values.specFields}
            errors={errors}
            onChange={setSpec}
          />
        </>
      )}

      {values.type === "ACCESSORY" && (
        <div className="grid gap-3">
          {values.customSpecs.map((c, i) => (
            <div key={c.uid} className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]">
              <Field
                id={`specs.custom.${i}.label`}
                label="Label"
                error={errors[`specs.custom.${i}.label`]}
              >
                <Input
                  {...fieldAria(`specs.custom.${i}.label`, errors[`specs.custom.${i}.label`])}
                  value={c.label}
                  maxLength={40}
                  placeholder="Material"
                  onChange={(e) =>
                    set((prev) => ({
                      customSpecs: prev.customSpecs.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    }))
                  }
                />
              </Field>
              <Field
                id={`specs.custom.${i}.value`}
                label="Value"
                error={errors[`specs.custom.${i}.value`]}
              >
                <Input
                  {...fieldAria(`specs.custom.${i}.value`, errors[`specs.custom.${i}.value`])}
                  value={c.value}
                  maxLength={120}
                  placeholder="CNC aluminium"
                  onChange={(e) =>
                    set((prev) => ({
                      customSpecs: prev.customSpecs.map((x, j) =>
                        j === i ? { ...x, value: e.target.value } : x,
                      ),
                    }))
                  }
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove spec ${i + 1}`}
                onClick={() =>
                  set((prev) => ({ customSpecs: prev.customSpecs.filter((_, j) => j !== i) }))
                }
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            disabled={values.customSpecs.length >= 20}
            onClick={() =>
              set((prev) => ({
                customSpecs: [...prev.customSpecs, { uid: uid(), label: "", value: "" }],
              }))
            }
          >
            <Plus aria-hidden />
            Add spec
          </Button>
        </div>
      )}
    </section>
  );
}

function SpecGrid({
  fields,
  values,
  errors,
  onChange,
}: {
  fields: SpecField[];
  values: Record<string, string>;
  errors: Record<string, string>;
  onChange: (key: string, v: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((f) => {
        const id = `specs.${f.key}`;
        const error = errors[id];
        const value = values[f.key] ?? "";
        if (f.kind === "pins" || f.kind === "boolean") {
          return (
            <Field key={f.key} id={id} label={f.label} error={error}>
              <select
                {...fieldAria(id, error)}
                value={value}
                className={selectCls}
                onChange={(e) => onChange(f.key, e.target.value)}
              >
                <option value="">Not specified</option>
                {f.kind === "pins" ? (
                  <>
                    <option value="3">3-pin</option>
                    <option value="5">5-pin</option>
                  </>
                ) : (
                  <>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </>
                )}
              </select>
            </Field>
          );
        }
        return (
          <Field
            key={f.key}
            id={id}
            label={f.unit ? `${f.label} (${f.unit})` : f.label}
            error={error}
          >
            <Input
              {...fieldAria(id, error)}
              value={value}
              placeholder={f.placeholder}
              inputMode={f.kind === "number" ? "decimal" : undefined}
              className={f.kind === "number" ? "font-mono" : undefined}
              maxLength={f.kind === "text" ? 60 : 10}
              onChange={(e) =>
                onChange(
                  f.key,
                  f.kind === "number" ? e.target.value.replace(/[^\d.]/g, "") : e.target.value,
                )
              }
            />
          </Field>
        );
      })}
    </div>
  );
}
