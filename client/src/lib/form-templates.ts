import type { RJSFSchema, TemplatesType, UiSchema } from '@rjsf/utils'
import { withLineOrder } from './labels'
import {
  AddButton, ArrayFieldItemTemplate, ArrayFieldTemplate, CopyButton, FieldTemplate, MoveDownButton, MoveUpButton, ObjectFieldTemplate, RemoveButton,
} from '../components/formTemplates'

/** RJSF templates used by every form: lists are grids (a column per field, typed in place). */
export const formTemplates: Partial<TemplatesType> = {
  ArrayFieldTemplate,
  ArrayFieldItemTemplate,
  FieldTemplate,
  ObjectFieldTemplate,
  ButtonTemplates: { AddButton, MoveUpButton, MoveDownButton, RemoveButton, CopyButton } as unknown as TemplatesType['ButtonTemplates'],
}

/**
 * Lists can copy a line ("Copy line") unless the form's uiSchema turns it off, and their columns start with the
 * fields people look for (document, item, quantity, price…) unless the form sets its own order.
 */
export function withListOptions(uiSchema?: UiSchema, schema?: RJSFSchema): UiSchema {
  const global = (uiSchema?.['ui:globalOptions'] ?? {}) as Record<string, unknown>
  const ordered = schema ? withLineOrder(schema, uiSchema ?? {}) : uiSchema
  return { ...ordered, 'ui:globalOptions': { copyable: true, ...global } }
}
