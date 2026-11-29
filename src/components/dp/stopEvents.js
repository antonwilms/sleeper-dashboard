// Event guards for an interactive element nested inside a clickable one (a DefinitionPopover inside a
// row or a sortable header). Only Enter/Space are stopped on keydown, so Escape still reaches
// DefinitionPopover's document listener.
export const stop = e => e.stopPropagation()
export const stopActivate = e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation() }
