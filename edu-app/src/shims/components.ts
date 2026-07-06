import { defineComponent, h } from 'vue'

export const ScrollView = defineComponent({
  name: 'scroll-view',
  props: {
    scrollX: Boolean,
    scrollY: Boolean,
    scrollTop: [Number, String],
    scrollLeft: [Number, String],
    upperThreshold: { type: [Number, String], default: 50 },
    lowerThreshold: { type: [Number, String], default: 50 },
    scrollIntoView: String,
    scrollWithAnimation: Boolean,
  },
  setup(props, { slots }) {
    return () =>
      h(
        'div',
        {
          class: 'scroll-view',
          style: {
            overflowX: props.scrollX ? 'auto' : undefined,
            overflowY: props.scrollY ? 'auto' : undefined,
            height: props.scrollY ? '100%' : undefined,
          },
        },
        slots.default?.()
      )
  },
})

export const Swiper = defineComponent({
  name: 'swiper',
  props: {
    current: { type: Number, default: 0 },
    autoplay: Boolean,
    interval: { type: Number, default: 5000 },
    duration: { type: Number, default: 500 },
    circular: Boolean,
    vertical: Boolean,
    indicatorDots: Boolean,
  },
  emits: ['change'],
  setup(props, { slots, emit }) {
    return () =>
      h(
        'div',
        {
          class: 'swiper',
        },
        slots.default?.()
      )
  },
})

export const SwiperItem = defineComponent({
  name: 'swiper-item',
  setup(_, { slots }) {
    return () => h('div', { class: 'swiper-item' }, slots.default?.())
  },
})

export const RichText = defineComponent({
  name: 'rich-text',
  props: {
    nodes: [String, Array],
  },
  setup(props) {
    return () => h('div', { class: 'rich-text', innerHTML: typeof props.nodes === 'string' ? props.nodes : '' })
  },
})

export const Picker = defineComponent({
  name: 'picker',
  props: {
    mode: { type: String, default: 'selector' },
    range: Array,
    value: [Number, String, Array],
  },
  emits: ['change', 'cancel'],
  setup(props, { slots, emit }) {
    return () => h('div', { class: 'picker' }, slots.default?.())
  },
})

export function registerGlobalComponents(app: any) {
  app.component('scroll-view', ScrollView)
  app.component('swiper', Swiper)
  app.component('swiper-item', SwiperItem)
  app.component('rich-text', RichText)
  app.component('picker', Picker)
}
