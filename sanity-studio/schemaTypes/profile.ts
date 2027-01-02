import {createElement} from 'react'
import {defineField, defineType} from 'sanity'
import {HugeiconsIcon} from '@hugeicons/react'
import type {IconSvgElement} from '@hugeicons/react'
import {
  Image02Icon,
  Video01Icon,
  MusicNote01Icon,
  WorkoutRunIcon,
  MapPinpoint01Icon,
  GithubIcon,
  FilmIcon,
  Cards02Icon,
  GameController03Icon,
  InformationCircleIcon,
  DashboardSquare01Icon,
  ShoppingBag02Icon,
  TextFontIcon,
} from '@hugeicons/core-free-icons'
import {IconInput} from './components/IconInput'
import {hugeIconMap} from './lib/hugeIcons'

// Fixed glyph per story type (shown in the "add item" menu + as list-row
// fallback media) — distinct from the per-entry `icon` data field below,
// which lets the editor pick any HugeIcon per entry.
function storyTypeIcon(icon: IconSvgElement) {
  return () => createElement(HugeiconsIcon, {icon, size: 16})
}

// Renders the editor-picked `icon` field (by name, via IconInput below) as
// list-row media, so the list matches what actually renders on the card.
// Falls back to undefined — which leaves the type's fixed storyTypeIcon
// glyph showing — when unset.
function pickedIconMedia(icon?: string) {
  const iconData = icon ? hugeIconMap[icon] : undefined
  return iconData ? () => createElement(HugeiconsIcon, {icon: iconData, size: 20}) : undefined
}

// Carte « favoris » (apps, marques, fonderies) : une liste courte de noms avec logo et
// lien. Le logo se résout côté site : image chargée ici, sinon l'icône de
// l'App Store (lien apps.apple.com), sinon le favicon du site, sinon l'initiale.
function favoritesStory({
  name,
  title,
  icon,
  defaultLabel,
  maxItems,
  initialItems,
}: {
  name: string
  title: string
  icon: IconSvgElement
  defaultLabel: string
  maxItems: number
  initialItems: {name: string; url?: string}[]
}) {
  return {
    type: 'object',
    name,
    title,
    icon: storyTypeIcon(icon),
    preview: {
      select: {cardTitle: 'cardTitle', icon: 'icon', items: 'items'},
      prepare({
        cardTitle,
        icon: picked,
        items,
      }: {
        cardTitle?: string
        icon?: string
        items?: {name?: string}[]
      }) {
        return {
          title: cardTitle || defaultLabel,
          subtitle: (items ?? []).map((item) => item.name).filter(Boolean).join(' · '),
          media: pickedIconMedia(picked),
        }
      },
    },
    fields: [
      defineField({
        name: 'icon',
        title: 'Icon',
        type: 'string',
        description: 'Leave empty to use the default icon for this card.',
        components: {input: IconInput},
      }),
      defineField({
        name: 'cardTitle',
        title: 'Label',
        type: 'string',
        placeholder: defaultLabel,
      }),
      defineField({
        name: 'items',
        title: 'Items',
        description: `Up to ${maxItems}.`,
        type: 'array',
        initialValue: initialItems.map((item, i) => ({_key: `init${i}`, ...item})),
        validation: (Rule) => Rule.max(maxItems),
        of: [
          {
            type: 'object',
            name: 'favoriteItem',
            title: 'Item',
            preview: {select: {title: 'name', subtitle: 'note', media: 'logo'}},
            fields: [
              defineField({
                name: 'name',
                title: 'Name',
                type: 'string',
                validation: (Rule) => Rule.required(),
              }),
              defineField({
                name: 'note',
                title: 'Note (optional)',
                description: 'One short line under the name, e.g. what you love about it.',
                type: 'string',
              }),
              defineField({
                name: 'url',
                title: 'Link',
                description:
                  'App Store link (apps.apple.com) for an app: its icon is used as the logo. Website otherwise: its favicon is used.',
                type: 'url',
              }),
              defineField({
                name: 'affiliateUrl',
                title: 'Affiliate / referral link (optional)',
                description:
                  'Opened on click instead of Link (Link still provides the logo). Marked with a small gift badge.',
                type: 'url',
              }),
              defineField({
                name: 'logo',
                title: 'Logo (optional)',
                description: 'Overrides the logo found from the link.',
                type: 'image',
              }),
            ],
          },
        ],
      }),
    ],
  }
}

export const profileType = defineType({
  name: 'profile',
  title: 'Profile',
  type: 'document',
  preview: {
    select: {firstName: 'firstName', lastName: 'lastName', media: 'stories.0.image'},
    prepare({firstName, lastName, media}: {firstName?: string; lastName?: string; media?: unknown}) {
      return {
        title: [firstName, lastName].filter(Boolean).join(' ') || 'Profile',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        media: media as any,
      }
    },
  },
  fields: [
    defineField({
      name: 'firstName',
      title: 'First Name',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'lastName',
      title: 'Last Name',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'pseudo',
      title: 'Pseudo',
      type: 'string',
    }),
    defineField({
      name: 'jobTitle',
      title: 'Job title',
      type: 'string',
    }),
    defineField({
      name: 'bio',
      title: 'Bio (English)',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'bioFr',
      title: 'Bio (French)',
      description: 'Shown on the French Info page and in the French resume.',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'stories',
      title: 'Stories',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'storyPhoto',
          title: 'Photo',
          icon: storyTypeIcon(Image02Icon),
          preview: {
            select: {media: 'image', cardTitle: 'cardTitle', caption: 'caption', icon: 'icon'},
            prepare({
              media,
              cardTitle,
              caption,
              icon,
            }: {
              media?: unknown
              cardTitle?: string
              caption?: string
              icon?: string
            }) {
              return {
                title: cardTitle || 'Photo',
                subtitle: caption,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                media: (media as any) ?? pickedIconMedia(icon),
              }
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Photo',
            }),
            defineField({
              name: 'image',
              title: 'Image',
              type: 'image',
              options: {hotspot: true},
            }),
            defineField({
              name: 'morePhotos',
              title: 'More photos',
              description:
                'Optional. The card shows the image above first, then the next photo of this list each time the stack comes back around.',
              type: 'array',
              of: [{type: 'image', options: {hotspot: true}}],
              options: {layout: 'grid'},
            }),
            defineField({name: 'alt', title: 'Alt text', type: 'string'}),
            defineField({name: 'caption', title: 'Caption', type: 'string'}),
          ],
        },
        {
          type: 'object',
          name: 'storyVideo',
          title: 'Video',
          icon: storyTypeIcon(Video01Icon),
          preview: {
            select: {cardTitle: 'cardTitle', caption: 'caption', icon: 'icon'},
            prepare({
              cardTitle,
              caption,
              icon,
            }: {
              cardTitle?: string
              caption?: string
              icon?: string
            }) {
              return {title: cardTitle || 'Video', subtitle: caption, media: pickedIconMedia(icon)}
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Video',
            }),
            defineField({
              name: 'file',
              title: 'Video file',
              type: 'file',
              options: {accept: 'video/*'},
            }),
            defineField({
              name: 'url',
              title: 'External URL',
              type: 'url',
            }),
            defineField({name: 'caption', title: 'Caption', type: 'string'}),
          ],
        },
        {
          type: 'object',
          name: 'storyAppleMusic',
          title: 'Music',
          icon: storyTypeIcon(MusicNote01Icon),
          preview: {
            select: {subtitle: 'url', cardTitle: 'cardTitle', icon: 'icon'},
            prepare({
              subtitle,
              cardTitle,
              icon,
            }: {
              subtitle?: string
              cardTitle?: string
              icon?: string
            }) {
              return {title: cardTitle || 'Music', subtitle, media: pickedIconMedia(icon)}
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Music',
            }),
            defineField({
              name: 'url',
              title: 'Apple Music Playlist',
              type: 'url',
              validation: (Rule) => Rule.required(),
            }),
          ],
        },
        {
          type: 'object',
          name: 'storyStrava',
          title: 'Activity',
          icon: storyTypeIcon(WorkoutRunIcon),
          preview: {
            select: {subtitle: 'shareUrl', cardTitle: 'cardTitle', icon: 'icon'},
            prepare({
              subtitle,
              cardTitle,
              icon,
            }: {
              subtitle?: string
              cardTitle?: string
              icon?: string
            }) {
              return {title: cardTitle || 'Activity', subtitle, media: pickedIconMedia(icon)}
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Activity',
            }),
            defineField({
              name: 'shareUrl',
              title: 'StatsHunters Profile',
              type: 'url',
              validation: (Rule) => Rule.required(),
            }),
          ],
        },
        {
          type: 'object',
          name: 'storyAppleMaps',
          title: 'Location',
          icon: storyTypeIcon(MapPinpoint01Icon),
          preview: {
            select: {subtitle: 'address', label: 'label', cardTitle: 'cardTitle', icon: 'icon'},
            prepare({
              subtitle,
              label,
              cardTitle,
              icon,
            }: {
              subtitle?: string
              label?: string
              cardTitle?: string
              icon?: string
            }) {
              return {
                title: cardTitle || 'Location',
                subtitle: label ?? subtitle,
                media: pickedIconMedia(icon),
              }
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Location',
            }),
            defineField({
              name: 'address',
              title: 'Address',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              // Distinct from the card's `cardTitle`/"Label" above — this one
              // overrides just the address subtitle text (e.g. "Home" instead
              // of the raw geocoded address), so it's titled to disambiguate.
              name: 'label',
              title: 'Address label (optional)',
              type: 'string',
            }),
          ],
        },
        {
          type: 'object',
          name: 'storyGithub',
          title: 'Code',
          icon: storyTypeIcon(GithubIcon),
          preview: {
            select: {subtitle: 'username', cardTitle: 'cardTitle', icon: 'icon'},
            prepare({
              subtitle,
              cardTitle,
              icon,
            }: {
              subtitle?: string
              cardTitle?: string
              icon?: string
            }) {
              return {title: cardTitle || 'Code', subtitle, media: pickedIconMedia(icon)}
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Code',
            }),
            defineField({
              name: 'username',
              title: 'GitHub Username',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
          ],
        },
        {
          type: 'object',
          name: 'storyLetterboxd',
          title: 'Movies',
          icon: storyTypeIcon(FilmIcon),
          preview: {
            select: {subtitle: 'username', cardTitle: 'cardTitle', icon: 'icon'},
            prepare({
              subtitle,
              cardTitle,
              icon,
            }: {
              subtitle?: string
              cardTitle?: string
              icon?: string
            }) {
              return {title: cardTitle || 'Movies', subtitle, media: pickedIconMedia(icon)}
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'Movies',
            }),
            defineField({
              name: 'username',
              title: 'Letterboxd Username',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
          ],
        },
        {
          type: 'object',
          name: 'storyBgg',
          title: 'Board Games',
          icon: storyTypeIcon(Cards02Icon),
          preview: {
            select: {subtitle: 'username', cardTitle: 'cardTitle', icon: 'icon'},
            prepare({
              subtitle,
              cardTitle,
              icon,
            }: {
              subtitle?: string
              cardTitle?: string
              icon?: string
            }) {
              return {
                title: cardTitle || 'Board Games',
                subtitle,
                media: pickedIconMedia(icon),
              }
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              // Frontend default reads "Top Board Games" (the card shows a
              // ranked top-3, not just "Board Games") — shown here so the
              // placeholder matches what actually renders when left blank.
              placeholder: 'Top Board Games',
            }),
            defineField({
              name: 'username',
              title: 'BoardGameGeek Username',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
          ],
        },
        {
          type: 'object',
          name: 'storyVideoGames',
          title: 'Video Games',
          icon: storyTypeIcon(GameController03Icon),
          preview: {
            select: {cardTitle: 'cardTitle', icon: 'icon', games: 'games'},
            prepare({
              cardTitle,
              icon,
              games,
            }: {
              cardTitle?: string
              icon?: string
              games?: Array<{name?: string}>
            }) {
              const names = (games ?? []).map((game) => game.name).filter(Boolean)
              return {
                title: cardTitle || 'fav video games',
                subtitle: names.length ? names.join(' · ') : 'Valorant, trailer video (default)',
                media: pickedIconMedia(icon),
              }
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'cardTitle',
              title: 'Label',
              type: 'string',
              placeholder: 'fav video games',
            }),
            defineField({
              name: 'background',
              title: 'Background',
              type: 'image',
              description: 'Shown blurred behind the icons. Leave empty to use the default Valorant artwork.',
            }),
            defineField({
              name: 'games',
              title: 'Games',
              type: 'array',
              description:
                'In order, favorite first (up to 4 are shown). Leave empty to show the Valorant trailer video. Valorant and TFT get their app icon automatically when none is set.',
              validation: (Rule) => Rule.max(4),
              of: [
                {
                  type: 'object',
                  name: 'videoGame',
                  title: 'Game',
                  preview: {select: {title: 'name', media: 'image'}},
                  fields: [
                    defineField({
                      name: 'name',
                      title: 'Name',
                      type: 'string',
                      validation: (Rule) => Rule.required(),
                    }),
                    defineField({
                      name: 'image',
                      title: 'App icon',
                      type: 'image',
                      description: 'Square image, shown as a rounded app icon.',
                    }),
                    defineField({name: 'url', title: 'Link', type: 'url'}),
                  ],
                },
              ],
            }),
          ],
        },
        {
          // Legacy: the old live "last Valorant match" card. Kept only so the
          // existing item still opens in the Studio; the site now renders it
          // as the Valorant trailer video. Replace it with a
          // "Video Games" item, then this type can go.
          type: 'object',
          name: 'storyValorant',
          title: 'Valorant (old, replace with Video Games)',
          icon: storyTypeIcon(GameController03Icon),
          preview: {
            select: {cardTitle: 'cardTitle', icon: 'icon'},
            prepare({cardTitle, icon}: {cardTitle?: string; icon?: string}) {
              return {
                title: cardTitle || 'Valorant',
                subtitle: 'Old card, shown as the Valorant trailer on the site',
                media: pickedIconMedia(icon),
              }
            },
          },
          fields: [
            defineField({name: 'icon', title: 'Icon', type: 'string', hidden: true}),
            defineField({name: 'cardTitle', title: 'Label', type: 'string', readOnly: true}),
            defineField({name: 'trackerUrl', title: 'Tracker.gg Profile', type: 'url', readOnly: true}),
            defineField({name: 'region', title: 'Region', type: 'string', hidden: true}),
          ],
        },
        favoritesStory({
          name: 'storyFavoriteApps',
          title: 'Apps',
          icon: DashboardSquare01Icon,
          defaultLabel: 'Apps',
          maxItems: 8,
          initialItems: [
            {name: 'Bump', url: 'https://apps.apple.com/fr/app/id6471519217'},
            {name: 'Ami'},
            {name: 'Joko', url: 'https://apps.apple.com/fr/app/id1378996692'},
          ],
        }),
        favoritesStory({
          name: 'storyFavoriteBrands',
          title: 'Brands',
          icon: ShoppingBag02Icon,
          defaultLabel: 'Brands',
          maxItems: 8,
          initialItems: [
            {name: 'Apple', url: 'https://www.apple.com'},
            {name: 'Nothing', url: 'https://nothing.tech'},
            {name: 'Trendt Vision'},
            {name: 'On', url: 'https://www.on.com'},
          ],
        }),
        favoritesStory({
          name: 'storyFavoriteFoundries',
          title: 'Favorite foundries',
          icon: TextFontIcon,
          defaultLabel: 'Favorite foundries',
          maxItems: 4,
          initialItems: [{name: 'Pangram Pangram', url: 'https://pangrampangram.com'}],
        }),
        {
          type: 'object',
          name: 'storyFact',
          title: 'Fact',
          icon: storyTypeIcon(InformationCircleIcon),
          preview: {
            select: {label: 'label', value: 'value', icon: 'icon'},
            prepare({
              label,
              value,
              icon,
            }: {
              label?: string
              value?: string
              icon?: string
            }) {
              return {
                title: label ?? 'Fact',
                subtitle: value,
                // Icon takes the list-row thumbnail slot (matches every other
                // story type) rather than the optional illustration `image`,
                // which is only used on the actual rendered card.
                media: pickedIconMedia(icon),
              }
            },
          },
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon',
              type: 'string',
              description: 'Leave empty to use the default icon for this card.',
              components: {input: IconInput},
            }),
            defineField({
              name: 'label',
              title: 'Label',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'value',
              title: 'Value',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'tagline',
              title: 'Tagline (optional)',
              type: 'string',
            }),
            defineField({
              name: 'image',
              title: 'Illustration (optional)',
              type: 'image',
              options: {hotspot: true},
            }),
          ],
        },
      ],
    }),
    defineField({
      name: 'socials',
      title: 'Social links',
      description: 'Shown under the bio on the Info page. One entry per platform.',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'social',
          title: 'Social link',
          fields: [
            defineField({
              name: 'platform',
              title: 'Platform',
              type: 'string',
              options: {
                list: [
                  {title: 'LinkedIn', value: 'linkedin'},
                  {title: 'GitHub', value: 'github'},
                  {title: 'Figma Community', value: 'figma'},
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
            defineField({
              name: 'side',
              title: 'Side',
              description: 'Where the link sits on the Info page, under the bio.',
              type: 'string',
              options: {
                list: [
                  {title: 'Left', value: 'left'},
                  {title: 'Right', value: 'right'},
                ],
                layout: 'radio',
                direction: 'horizontal',
              },
              initialValue: 'left',
            }),
          ],
          preview: {
            select: {platform: 'platform', url: 'url', side: 'side'},
            prepare({platform, url, side}: {platform?: string; url?: string; side?: string}) {
              const titles: Record<string, string> = {
                linkedin: 'LinkedIn',
                github: 'GitHub',
                figma: 'Figma Community',
              }
              return {
                title: (platform && titles[platform]) || 'Social link',
                subtitle: `${side === 'right' ? 'Right' : 'Left'} · ${url ?? ''}`,
              }
            },
          },
        },
      ],
      validation: (Rule) =>
        Rule.custom((socials?: Array<{platform?: string}>) => {
          const platforms = (socials ?? []).map((s) => s.platform).filter(Boolean)
          return new Set(platforms).size === platforms.length
            ? true
            : 'Each platform can only be added once.'
        }),
    }),
  ],
})
