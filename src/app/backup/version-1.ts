const day = {
  type: 'string',
  pattern: '^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d\\.\\d{3}Z$',
} as const;

// Files like this are out there. Never change it, but add a version beside it.
export const version1 = {
  type: 'object',
  properties: {
    format: { type: 'string', enum: ['aner-backup'] },
    version: { type: 'integer', enum: [1] },
    savedAt: day,
    trees: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', pattern: '^[\\w-]+$' },
          title: { type: 'string' },
          createdAt: day,
          changedAt: day,
          photosChangedAt: day,
          gedcom: { type: 'string' },
          photos: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                file: { type: 'string' },
                path: { type: 'string' },
                type: { type: 'string' },
              },
              required: ['file', 'path', 'type'],
            },
          },
        },
        required: ['id', 'title', 'createdAt', 'changedAt', 'gedcom', 'photos'],
      },
    },
  },
  required: ['format', 'version', 'savedAt', 'trees'],
} as const;
