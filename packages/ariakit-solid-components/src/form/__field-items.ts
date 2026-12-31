import type { FormStoreItem, FormStoreState } from "./form-store.ts";

type FieldItems = Partial<Record<FormStoreItem["type"], FormStoreItem>>;

const cache = new WeakMap<FormStoreState["items"], Map<string, FieldItems>>();

/**
 * Returns the first item of each type that belongs to the field with the given
 * name. Every label and control looks up its field again when the items change,
 * so they share one index instead of scanning all the items.
 */
export function getFieldItems(items: FormStoreState["items"], name: string) {
  let fields = cache.get(items);
  if (!fields) {
    fields = new Map();
    for (const item of items) {
      let fieldItems = fields.get(item.name);
      if (!fieldItems) {
        fieldItems = {};
        fields.set(item.name, fieldItems);
      }

      fieldItems[item.type] ??= item;
    }
    cache.set(items, fields);
  }

  return fields.get(name);
}
