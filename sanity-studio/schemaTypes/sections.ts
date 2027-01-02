import {defineArrayMember, defineField, defineType} from 'sanity'
import {ColorInput} from './components/ColorInput'
import {IconInput} from './components/IconInput'

// ── inlineTools (au fil d'un texte) ───────────────────────────────────────────

export const inlineTools = defineType({
  name: 'inlineTools',
  title: 'Tools',
  type: 'object',
  preview: {
    select: {tools: 'tools'},
    prepare({tools}: {tools?: unknown[]}) {
      return {title: 'Tools', subtitle: `${tools?.length ?? 0} tools`}
    },
  },
  fields: [
    defineField({
      name: 'tools',
      title: 'Tools',
      description: 'Shown as a small stack of icons inside the sentence, with the name on hover.',
      type: 'array',
      validation: (Rule) => Rule.required().min(1),
      of: [
        defineArrayMember({type: 'reference', to: [{type: 'tool'}]}),
        defineArrayMember({
          type: 'object',
          name: 'customTool',
          title: 'Other tool (not on the Info page)',
          preview: {select: {title: 'name', media: 'logo'}},
          fields: [
            defineField({
              name: 'name',
              title: 'Name',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'logo',
              title: 'Logo',
              type: 'image',
              validation: (Rule) => Rule.required(),
            }),
            defineField({name: 'url', title: 'Link', type: 'url'}),
          ],
        }),
      ],
    }),
  ],
})

// ── 1. blockText ──────────────────────────────────────────────────────────────

export const blockText = defineType({
  name: 'blockText',
  title: 'Text',
  type: 'object',
  preview: {
    prepare() {
      return {title: 'Text'}
    },
  },
  fields: [
    defineField({
      name: 'body',
      title: 'Body',
      type: 'array',
      validation: (Rule) => Rule.required(),
      of: [
        defineArrayMember({
          type: 'block',
          styles: [
            {title: 'Normal', value: 'normal'},
            {title: 'H2', value: 'h2'},
            {title: 'H3', value: 'h3'},
            {title: 'H4', value: 'h4'},
          ],
          lists: [
            {title: 'Bullet', value: 'bullet'},
            {title: 'Number', value: 'number'},
          ],
          marks: {
            decorators: [
              {title: 'Strong', value: 'strong'},
              {title: 'Emphasis', value: 'em'},
              {title: 'Code', value: 'code'},
            ],
            annotations: [
              defineArrayMember({
                name: 'link',
                type: 'object',
                title: 'Link',
                fields: [
                  defineField({
                    name: 'href',
                    title: 'URL',
                    type: 'url',
                    validation: (rule) => rule.uri({scheme: ['http', 'https', 'mailto']}),
                  }),
                  defineField({
                    name: 'blank',
                    title: 'Open in new tab',
                    type: 'boolean',
                    initialValue: true,
                  }),
                ],
              }),
            ],
          },
          of: [defineArrayMember({type: 'inlineTools'})],
        }),
      ],
    }),
  ],
})

// ── 2. blockMedia ─────────────────────────────────────────────────────────────

export const blockMedia = defineType({
  name: 'blockMedia',
  title: 'Media',
  type: 'object',
  preview: {
    select: {items: 'items'},
    prepare({items}: {items?: unknown[]}) {
      const count = Array.isArray(items) ? items.length : 0
      return {title: 'Media', subtitle: `${count} item${count !== 1 ? 's' : ''}`}
    },
  },
  fields: [
    defineField({
      name: 'layout',
      title: 'Layout',
      description: 'Auto: 2 side by side, 3 as one large + two stacked. Row: every item on one line, same height. Carousel: same height, overflows to the right, arrows to scroll.',
      type: 'string',
      options: {
        list: [
          {title: 'Auto', value: 'auto'},
          {title: 'Row', value: 'row'},
          {title: 'Carousel', value: 'carousel'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 'auto',
    }),
    defineField({
      name: 'title',
      title: 'Group title',
      description: 'Optional. Carousel: shown top left, facing the arrows. Other layouts: one caption under the whole group.',
      type: 'string',
      hidden: ({parent}) => ((parent as {items?: unknown[]})?.items?.length ?? 0) < 2,
    }),
    defineField({
      name: 'items',
      title: 'Items',
      type: 'array',
      validation: (Rule) => Rule.required().min(1),
      of: [
        defineArrayMember({
          type: 'object',
          name: 'mediaItem',
          title: 'Media item',
          preview: {
            select: {mediaType: 'mediaType', image: 'image', caption: 'caption'},
            prepare({
              mediaType,
              image,
              caption,
            }: {
              mediaType?: string
              image?: unknown
              caption?: string
            }) {
              return {
                title: mediaType === 'video' ? 'Video' : mediaType === 'embed' ? 'Embed' : 'Image',
                subtitle: caption,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                media: mediaType !== 'video' && mediaType !== 'embed' ? (image as any) : undefined,
              }
            },
          },
          fields: [
            defineField({
              name: 'mediaType',
              title: 'Type',
              type: 'string',
              options: {
                list: [
                  {title: 'Image', value: 'image'},
                  {title: 'Video', value: 'video'},
                  {title: 'Embed', value: 'embed'},
                ],
                layout: 'radio',
              },
              initialValue: 'image',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'image',
              title: 'Image',
              type: 'image',
              options: {hotspot: true},
              fields: [defineField({name: 'alt', title: 'Alt text', type: 'string'})],
              hidden: ({parent}) => {
                const p = parent as {mediaType?: string; videoSound?: boolean}
                return p?.mediaType !== 'image' && !(p?.mediaType === 'video' && p?.videoSound)
              },
            }),
            defineField({
              name: 'videoFile',
              title: 'Video file',
              type: 'file',
              options: {accept: 'video/*'},
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType !== 'video',
            }),
            defineField({
              name: 'videoUrl',
              title: 'External URL',
              type: 'url',
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType !== 'video',
            }),
            defineField({
              name: 'videoSound',
              title: 'Play with sound',
              description:
                'Shows a player with controls and sound instead of a silent loop. The image, if any, is the poster.',
              type: 'boolean',
              initialValue: false,
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType !== 'video',
            }),
            defineField({
              name: 'embedProvider',
              title: 'Provider',
              type: 'string',
              options: {
                list: [
                  {title: 'Figma', value: 'figma'},
                  {title: 'YouTube', value: 'youtube'},
                  {title: 'Vimeo', value: 'vimeo'},
                  {title: 'Lottie', value: 'lottie'},
                  {title: 'CodeSandbox', value: 'codesandbox'},
                  {title: 'Other', value: 'other'},
                ],
                layout: 'radio',
              },
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType !== 'embed',
            }),
            defineField({
              name: 'embedUrl',
              title: 'URL',
              type: 'url',
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType !== 'embed',
            }),
            defineField({
              name: 'embedScrollable',
              title: 'Scroll slider',
              description:
                'Renders the embed wider than its frame and adds a slider below it to pan across a wide mockup.',
              type: 'boolean',
              initialValue: false,
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType !== 'embed',
            }),
            defineField({
              name: 'embedScrollFactor',
              title: 'Scrollable width (× the frame)',
              description:
                'Roughly the mockup width / height ratio divided by 1.778. Higher = wider mockup, longer travel.',
              type: 'number',
              initialValue: 3,
              validation: (Rule) => Rule.min(1.5).max(10),
              hidden: ({parent}) => {
                const p = parent as {mediaType?: string; embedScrollable?: boolean}
                return p?.mediaType !== 'embed' || !p?.embedScrollable
              },
            }),
            defineField({
              name: 'caption',
              title: 'Caption',
              description: 'Optional. In a carousel, the legend title under the media (left aligned).',
              type: 'string',
            }),
            defineField({
              name: 'description',
              title: 'Description',
              description: 'Optional. Carousel only: a line or two under the caption.',
              type: 'text',
              rows: 2,
            }),
            defineField({
              name: 'link',
              title: 'Link',
              description: 'Optional. Clicking the image or video opens this URL in a new tab.',
              type: 'url',
              validation: (Rule) => Rule.uri({scheme: ['http', 'https', 'mailto']}),
              hidden: ({parent}) => (parent as {mediaType?: string})?.mediaType === 'embed',
            }),
          ],
        }),
      ],
    }),
  ],
})

// ── 3. blockCard ──────────────────────────────────────────────────────────────

export const blockCard = defineType({
  name: 'blockCard',
  title: 'Card',
  type: 'object',
  preview: {
    select: {items: 'items'},
    prepare({items}: {items?: unknown[]}) {
      const count = Array.isArray(items) ? items.length : 0
      return {title: 'Card', subtitle: `${count} item${count !== 1 ? 's' : ''}`}
    },
  },
  fields: [
    defineField({
      name: 'items',
      title: 'Items',
      type: 'array',
      validation: (Rule) => Rule.required().min(1).max(3),
      of: [
        defineArrayMember({
          type: 'object',
          name: 'cardItem',
          title: 'Card',
          preview: {
            select: {icon: 'icon', value: 'value', unit: 'unit', title: 'title'},
            prepare({
              icon,
              value,
              unit,
              title,
            }: {
              icon?: string
              value?: string
              unit?: string
              title?: string
            }) {
              const lead = value ? [value, unit].filter(Boolean).join(' ') : (icon ?? 'Card')
              return {title: lead, subtitle: title}
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              components: {input: IconInput},
            }),
            defineField({name: 'value', title: 'Data — Value', type: 'string'}),
            defineField({name: 'unit', title: 'Data — Unit', type: 'string'}),
            defineField({name: 'title', title: 'Title', type: 'text', rows: 3}),
            defineField({
              name: 'description',
              title: 'Description',
              type: 'array',
              of: [
                defineArrayMember({
                  type: 'block',
                  styles: [{title: 'Normal', value: 'normal'}],
                  lists: [],
                  marks: {
                    decorators: [
                      {title: 'Strong', value: 'strong'},
                      {title: 'Emphasis', value: 'em'},
                    ],
                    annotations: [],
                  },
                }),
              ],
            }),
            defineField({
              name: 'color',
              title: 'Color',
              type: 'string',
              components: {input: ColorInput},
            }),
          ],
        }),
      ],
    }),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
  ],
})

// ── 3b. blockFeatures ─────────────────────────────────────────────────────────
// Liste de fonctionnalités présentées une par une : média (image, GIF ou vidéo)
// d'un côté, titre, texte et interactions de l'autre, en alternance.

export const blockFeatures = defineType({
  name: 'blockFeatures',
  title: 'Features',
  type: 'object',
  preview: {
    select: {items: 'items'},
    prepare({items}: {items?: unknown[]}) {
      const count = Array.isArray(items) ? items.length : 0
      return {title: 'Features', subtitle: `${count} feature${count !== 1 ? 's' : ''}`}
    },
  },
  fields: [
    defineField({
      name: 'items',
      title: 'Features',
      type: 'array',
      validation: (Rule) => Rule.required().min(1),
      of: [
        defineArrayMember({
          type: 'object',
          name: 'featureItem',
          title: 'Feature',
          preview: {
            select: {title: 'title', shortcuts: 'shortcuts', image: 'image'},
            prepare({
              title,
              shortcuts,
              image,
            }: {
              title?: string
              shortcuts?: string[]
              image?: unknown
            }) {
              return {
                title: title ?? 'Feature',
                subtitle: Array.isArray(shortcuts) ? shortcuts.join(' · ') : undefined,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                media: image as any,
              }
            },
          },
          fields: [
            defineField({
              name: 'title',
              title: 'Title',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'description',
              title: 'Description',
              type: 'array',
              of: [
                defineArrayMember({
                  type: 'block',
                  styles: [{title: 'Normal', value: 'normal'}],
                  lists: [{title: 'Bullet', value: 'bullet'}],
                  marks: {
                    decorators: [
                      {title: 'Strong', value: 'strong'},
                      {title: 'Emphasis', value: 'em'},
                      {title: 'Code', value: 'code'},
                    ],
                    annotations: [
                      {
                        name: 'link',
                        type: 'object',
                        title: 'Link',
                        fields: [defineField({name: 'href', title: 'URL', type: 'url'})],
                      },
                    ],
                  },
                }),
              ],
            }),
            defineField({
              name: 'shortcuts',
              title: 'Interactions',
              description: 'Optional. One per entry, e.g. "Click", "⌘+Click", "⌥+L", "Hover".',
              type: 'array',
              of: [defineArrayMember({type: 'string'})],
              options: {layout: 'tags'},
            }),
            defineField({
              name: 'image',
              title: 'Image or GIF',
              type: 'image',
              options: {hotspot: true},
              fields: [defineField({name: 'alt', title: 'Alt text', type: 'string'})],
            }),
            defineField({
              name: 'videoFile',
              title: 'Video file',
              description: 'Optional. Replaces the image when set (muted loop).',
              type: 'file',
              options: {accept: 'video/*'},
            }),
            defineField({
              name: 'link',
              title: 'Link',
              description: 'Optional. Clicking the media opens this URL in a new tab.',
              type: 'url',
            }),
          ],
        }),
      ],
    }),
  ],
})

// ── 4. blockQuote ─────────────────────────────────────────────────────────────

export const blockQuote = defineType({
  name: 'blockQuote',
  title: 'Quote',
  type: 'object',
  preview: {
    select: {author: 'author'},
    prepare({author}: {author?: string}) {
      return {title: 'Quote', subtitle: author}
    },
  },
  fields: [
    defineField({
      name: 'quote',
      title: 'Quote',
      type: 'text',
      rows: 4,
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'author', title: 'Author', type: 'string'}),
    defineField({name: 'authorRole', title: 'Role / Title', type: 'string'}),
    defineField({
      name: 'avatar',
      title: 'Avatar',
      type: 'image',
      options: {hotspot: true},
    }),
  ],
})

// ── 5. blockCallout ───────────────────────────────────────────────────────────

export const blockCallout = defineType({
  name: 'blockCallout',
  title: 'Callout',
  type: 'object',
  preview: {
    select: {variant: 'variant', title: 'title'},
    prepare({variant, title}: {variant?: string; title?: string}) {
      return {
        title: 'Callout',
        subtitle: title ? `${variant} — ${title}` : variant,
      }
    },
  },
  fields: [
    defineField({
      name: 'variant',
      title: 'Variant',
      type: 'string',
      options: {
        list: [
          {title: 'Insight', value: 'insight'},
          {title: 'Warning', value: 'warning'},
          {title: 'Tip', value: 'tip'},
          {title: 'Result', value: 'result'},
        ],
        layout: 'radio',
      },
      initialValue: 'insight',
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'title', title: 'Title', type: 'string'}),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'text',
      rows: 4,
      validation: (Rule) => Rule.required(),
    }),
  ],
})

// ── 6. blockIntegration ───────────────────────────────────────────────────────

export const blockIntegration = defineType({
  name: 'blockIntegration',
  title: 'Integration',
  type: 'object',
  preview: {
    select: {provider: 'provider', url: 'url'},
    prepare({provider, url}: {provider?: string; url?: string}) {
      return {
        title: 'Integration',
        subtitle: [provider, url].filter(Boolean).join(' — '),
      }
    },
  },
  fields: [
    defineField({
      name: 'provider',
      title: 'Provider',
      type: 'string',
      options: {
        list: [
          {title: 'Figma', value: 'figma'},
          {title: 'YouTube', value: 'youtube'},
          {title: 'Vimeo', value: 'vimeo'},
          {title: 'Lottie', value: 'lottie'},
          {title: 'CodeSandbox', value: 'codesandbox'},
          {title: 'Other', value: 'other'},
        ],
        layout: 'radio',
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'url',
      title: 'URL',
      type: 'url',
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
  ],
})

// ── 7. sectionType ────────────────────────────────────────────────────────────

export const sectionType = defineType({
  name: 'section',
  title: 'Section',
  type: 'object',
  preview: {
    select: {title: 'title', blocks: 'blocks'},
    prepare({title, blocks}: {title?: string; blocks?: unknown[]}) {
      const count = Array.isArray(blocks) ? blocks.length : 0
      return {
        title: title || 'Untitled section',
        subtitle: `${count} block${count !== 1 ? 's' : ''}`,
      }
    },
  },
  fields: [
    defineField({
      name: 'icon',
      title: 'Icon',
      type: 'string',
      components: {input: IconInput},
    }),
    defineField({
      name: 'title',
      title: 'Title',
      description: 'Optional: leave empty for a section without a heading.',
      type: 'string',
    }),
    defineField({
      name: 'blocks',
      title: 'Blocks',
      type: 'array',
      validation: (Rule) => Rule.required().min(1),
      of: [
        defineArrayMember({type: 'blockText'}),
        defineArrayMember({type: 'blockMedia'}),
        defineArrayMember({type: 'blockCard'}),
        defineArrayMember({type: 'blockFeatures'}),
        defineArrayMember({type: 'blockQuote'}),
        defineArrayMember({type: 'blockCallout'}),
      ],
    }),
  ],
})
