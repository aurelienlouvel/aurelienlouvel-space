import {defineField, defineType} from 'sanity'

// Un sticker ou un commentaire laissé par un visiteur sur /play. Écrit par le site
// (`nextjs-app/src/lib/play-room`), jamais à la main : ici, on lit et on supprime.
export const playMarkType = defineType({
  name: 'playMark',
  title: 'Play marks',
  type: 'document',
  readOnly: true,
  orderings: [{name: 'newest', title: 'Plus récents', by: [{field: 'at', direction: 'desc'}]}],
  preview: {
    select: {kind: 'kind', text: 'text', sticker: 'sticker', name: 'name', at: 'at', space: 'space'},
    prepare: ({kind, text, sticker, name, at, space}) => ({
      title: kind === 'comment' ? text : `Sticker ${sticker}`,
      subtitle: `${name} · ${at?.slice(0, 10) ?? ''}${space === 'production' ? '' : ' · test'}`,
    }),
  },
  fields: [
    defineField({name: 'kind', title: 'Type', type: 'string'}),
    defineField({name: 'name', title: 'Pseudo', type: 'string'}),
    defineField({name: 'color', title: 'Couleur', type: 'string', hidden: true}),
    defineField({name: 'text', title: 'Commentaire', type: 'text', hidden: ({document}) => document?.kind !== 'comment'}),
    defineField({name: 'sticker', title: 'Sticker', type: 'string', hidden: ({document}) => document?.kind !== 'sticker'}),
    defineField({name: 'at', title: 'Posé le', type: 'datetime'}),
    defineField({name: 'space', title: 'Site', description: 'production, ou preview (previews et staging)', type: 'string'}),
    defineField({name: 'x', type: 'number', hidden: true}),
    defineField({name: 'y', type: 'number', hidden: true}),
    defineField({name: 'rot', type: 'number', hidden: true}),
    defineField({name: 'owner', type: 'string', hidden: true}),
  ],
})
