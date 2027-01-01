"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createProduct } from "@/actions/admin/products";
import { Field, fieldAria } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TYPES = [
  { value: "SWITCH", label: "Switch", hint: "Pack sizes, force and travel specs" },
  { value: "KEYCAP", label: "Keycap set", hint: "Profile, material and kits" },
  { value: "ACCESSORY", label: "Accessory", hint: "Tools, lube, cables" },
] as const;

export function NewProductForm({ categories }: { categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number]["value"]>("SWITCH");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  return (
    <form
      noValidate
      className="grid max-w-xl gap-5 rounded-lg border border-line bg-surface p-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await createProduct({ name, type, categoryId });
          if (!res.ok) {
            setErrors(res.fieldErrors ?? {});
            toast.error(res.message);
            document.getElementById(Object.keys(res.fieldErrors ?? {})[0] ?? "")?.focus();
            return;
          }
          toast.success(res.message ?? "Draft created.");
          router.replace(`/admin/products/${res.data.id}`);
        });
      }}
    >
      <Field id="name" label="Product name" required error={errors.name}>
        <Input
          {...fieldAria("name", errors.name)}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
        />
      </Field>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium">Product type</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {TYPES.map((t) => (
            <label
              key={t.value}
              className="flex cursor-pointer flex-col gap-0.5 rounded-md border border-line p-3 text-sm has-checked:border-violet-text has-checked:bg-violet/10 has-focus-visible:outline-2 has-focus-visible:outline-violet-text"
            >
              <input
                type="radio"
                name="type"
                value={t.value}
                checked={type === t.value}
                onChange={() => setType(t.value)}
                className="sr-only"
              />
              <span className="font-medium text-ivory">{t.label}</span>
              <span className="text-xs text-slate">{t.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field id="categoryId" label="Category" required error={errors.categoryId}>
        <select
          {...fieldAria("categoryId", errors.categoryId)}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        Create draft
      </Button>
    </form>
  );
}
