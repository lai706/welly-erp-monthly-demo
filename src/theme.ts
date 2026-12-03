import { definePreset, palette } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'

/**
 * 主題：以 Aura 為基礎，主色改為 #feda5b（黃）。
 * 黃色底配白字對比不足，因此主色上的文字（contrastColor）與選取狀態文字改用深色。
 */
export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: palette('#feda5b'),
    colorScheme: {
      light: {
        primary: {
          color: '{primary.500}',
          contrastColor: '{surface.900}',
          hoverColor: '{primary.600}',
          activeColor: '{primary.700}',
        },
        highlight: {
          background: '{primary.100}',
          focusBackground: '{primary.200}',
          color: '{primary.950}',
          focusColor: '{primary.950}',
        },
      },
    },
  },
})
