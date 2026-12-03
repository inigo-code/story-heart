// How the feed readers (podcasts, OPDS) treat entities. fast-xml-parser stops after 1,000 by default, and every &amp;
// in a feed counts, so busy podcast feeds (Finshots, The Diary of a CEO, The Mel Robbins Podcast) failed to open. The
// limits that guard against entity bombs (nesting depth, size, expanded length) stay.
export const ENTITIES = {
  enabled: true,
  maxTotalExpansions: 1_000_000,
  maxExpansionDepth: 10,
  maxEntitySize: 10_000,
  maxExpandedLength: 1_000_000,
};
