import type { FieldConfig } from '@/data-models/modelToFields';
import type { NgsiLdEntity } from '@/entities/types';
import { Field } from './Field';

interface SchemaDrivenFormProps {
  entity: NgsiLdEntity;
  fields: FieldConfig[];
  onAttrChange: (name: string, value: unknown) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}

export const SchemaDrivenForm = ({
  entity,
  fields,
  onAttrChange,
  errors,
  disabled,
}: SchemaDrivenFormProps) => (
  <div>
    {fields.map((f) => (
      <Field
        key={f.name}
        config={f}
        rawAttribute={entity[f.name]}
        onChange={(v) => onAttrChange(f.name, v)}
        error={errors?.[f.name]}
        disabled={disabled}
      />
    ))}
  </div>
);
