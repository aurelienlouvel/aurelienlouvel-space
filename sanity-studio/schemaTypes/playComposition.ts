import {defineArrayMember, defineField, defineType} from 'sanity'

// Composition de /play (singleton, id `playComposition`) : un grand carré dans
// lequel chaque artifact est posé à la main, puis répété en tuiles pour le
// scroll infini. S'édite visuellement sur le site, dans /play/edit ; ce
// document n'en est que le stockage. Sans élément, /play retombe sur le
// placement automatique.
export const playCompositionType = defineType({
  name: 'playComposition',
  title: 'Play composition',
  type: 'document',
  preview: {
    select: {items: 'items'},
    prepare: ({items}) => ({
      title: 'Play composition',
      subtitle: `${items?.length ?? 0} élément(s) posé(s)`,
    }),
  },
  fields: [
    defineField({
      name: 'size',
      title: 'Taille du carré (unités monde)',
      description: 'Côté de la tuile qui se répète à l’infini.',
      type: 'number',
      initialValue: 3200,
      validation: (Rule) => Rule.min(400).max(20000),
    }),
    defineField({
      name: 'items',
      title: 'Éléments',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'playItem',
          fields: [
            defineField({
              name: 'artifact',
              type: 'reference',
              to: [{type: 'artifact'}],
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'x',
              title: 'X (centre, depuis le centre du carré)',
              type: 'number',
            }),
            defineField({
              name: 'y',
              title: 'Y (centre, vers le haut)',
              type: 'number',
            }),
            defineField({
              name: 'scale',
              title: 'Échelle',
              description: '1 = taille par défaut (dans 400 × 480).',
              type: 'number',
              initialValue: 1,
            }),
            defineField({
              name: 'rotation',
              title: 'Rotation (degrés)',
              type: 'number',
              initialValue: 0,
            }),
          ],
          preview: {
            select: {title: 'artifact.title', x: 'x', y: 'y', scale: 'scale', rotation: 'rotation'},
            prepare: ({title, x, y, scale, rotation}) => ({
              title: title ?? 'Artifact',
              subtitle: `x ${Math.round(x ?? 0)} · y ${Math.round(y ?? 0)} · ×${(scale ?? 1).toFixed(2)} · ${Math.round(rotation ?? 0)}°`,
            }),
          },
        }),
      ],
    }),
    defineField({
      name: 'dots',
      title: 'Fond de points',
      type: 'object',
      options: {collapsible: true},
      fields: [
        defineField({name: 'enabled', title: 'Affichés', type: 'boolean', initialValue: true}),
        defineField({name: 'size', title: 'Diamètre (px)', type: 'number', initialValue: 1.6}),
        defineField({name: 'spacing', title: 'Espacement (unités monde)', type: 'number', initialValue: 44}),
        defineField({name: 'opacity', title: 'Opacité (0 à 1)', type: 'number', initialValue: 0.16}),
      ],
    }),
  ],
})
