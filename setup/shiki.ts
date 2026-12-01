import { defineShikiSetup } from '@slidev/types'

const whorl = {
  name: 'whorl',
  type: 'dark' as const,
  colors: {
    'editor.background': '#1a2030',
    'editor.foreground': '#e6e1d6',
  },
  tokenColors: [
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#8d96a8' } },
    { scope: ['keyword', 'storage', 'storage.type', 'storage.modifier', 'keyword.other', 'variable.language.self', 'variable.language.super', 'entity.name.lifetime', 'storage.modifier.lifetime', 'punctuation.definition.lifetime'], settings: { foreground: '#e2703a' } },
    { scope: ['entity.name.type', 'support.type', 'entity.name.type.rust', 'entity.name.type.struct', 'entity.name.type.enum', 'entity.name.type.trait', 'support.type.primitive', 'entity.name.type.numeric', 'entity.name.type.primitive', 'support.function.macro', 'entity.name.function.macro'], settings: { foreground: '#5bbfb2' } },
    { scope: ['string', 'string.quoted', 'punctuation.definition.string'], settings: { foreground: '#a8c97f' } },
    { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#f2d46b' } },
    { scope: ['entity.name.function', 'meta.attribute'], settings: { foreground: '#e6e1d6' } },
  ],
}

export default defineShikiSetup(() => ({
  themes: { dark: whorl, light: whorl },
}))
