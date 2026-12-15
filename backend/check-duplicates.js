
const mongoose = require('mongoose');
require('dotenv').config();

const Paper = require('./models/Paper');

function normalizeTitle(title = '') {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

async function checkDuplicates() {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/techhub'
    );

    // Fetch records from either source.
    const papers = await Paper.find({
      'sources.name': { $in: ['arxiv', 'openalex'] },
    }).lean();

    console.log('Total papers checked:', papers.length);

    const groups = new Map();

    for (const paper of papers) {
      const key = normalizeTitle(paper.title);

      if (!key) continue;

      if (!groups.has(key)) {
        groups.set(key, []);
      }

      groups.get(key).push(paper);
    }

    // Keep repeated titles where the group contains both sources.
    const duplicates = [...groups.entries()].filter(
      ([title, group]) => {
        if (!title || group.length < 2) return false;

        const hasArxiv = group.some((paper) =>
          paper.sources?.some((source) => source.name === 'arxiv')
        );

        const hasOpenAlex = group.some((paper) =>
          paper.sources?.some((source) => source.name === 'openalex')
        );

        return hasArxiv && hasOpenAlex;
      }
    );

    console.log('Cross-source repeated title groups:', duplicates.length);

    for (const [title, group] of duplicates) {
      console.log('\nNormalized title:', title);

      for (const paper of group) {
        console.log({
          title: paper.title,
          doi: paper.doi,
          arxivId: paper.arxivId,
          openalexId: paper.openalexId,
          sources: paper.sources,
        });
      }
    }
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

checkDuplicates();
