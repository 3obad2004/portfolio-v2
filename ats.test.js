import { describe, it, expect } from 'vitest';
import { analyzeJob, cvModel, cvChecks, sentences } from './ats.js';
import * as data from './data.js';

const content = { ...data };

describe('ATS job match', () => {
  it('finds matched and missing keywords', () => {
    const r = analyzeJob('We need a Python developer with ROS2, OpenCV and Docker. 3+ years experience. Bachelor degree.', content);
    expect(r.matched).toEqual(expect.arrayContaining(['Python', 'OpenCV']));
    expect(r.missing).toEqual(expect.arrayContaining(['ROS', 'Docker']));
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThan(100);
    expect(r.notes.join(' ')).toMatch(/3\+ years/);
  });
  it('matches whole words only', () => {
    const r = analyzeJob('Strong React skills', { ...content, skills: [{ group: 'x', items: ['C'] }], projects: [], experience: [] });
    expect(r.matched).not.toContain('React'); // "C" alone must not count as React
    expect(r.missing).toContain('React');
  });
  it('treats aliases as the same skill', () => {
    const r = analyzeJob('Experience with LLMs and retrieval-augmented generation', content);
    expect(r.matched).toEqual(expect.arrayContaining(['RAG']));
  });
  it('handles an empty job description', () => {
    expect(analyzeJob('', content)).toMatchObject({ score: 0, matched: [], missing: [], words: 0 });
  });
});

describe('CV model', () => {
  it('builds standard sections from the content', () => {
    const m = cvModel(content);
    expect(m.name).toBe('Abdelhamied Mohamed');
    expect(m.contact).toContain(data.links.email);
    expect(m.experience[0].bullets.length).toBeGreaterThan(1);
    expect(m.skills.length).toBe(data.skills.length);
  });
  it('checks for a phone number', () => {
    expect(cvChecks(content).find((c) => c.label === 'Phone number').ok).toBe(true);
    const noPhone = { ...content, links: { ...content.links, phone: '' } };
    expect(cvChecks(noPhone).find((c) => c.label === 'Phone number').ok).toBe(false);
  });
  it('splits text into bullet sentences', () => {
    expect(sentences('Built X. Ran 3 tests. Done!')).toEqual(['Built X.', 'Ran 3 tests.', 'Done!']);
  });
});
