/**
 * Demo data: `npm run seed` (from server/). Safe to re-run: it removes the old demo data first.
 * Everything here is fictional. Only accounts ending in @demo.local are touched.
 * Resumes are inserted directly (no NLP service needed), so the seed works offline.
 */
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { User } from '../models/User';
import { Resume } from '../models/Resume';
import { Analysis } from '../models/Analysis';
import { JobProfile } from '../models/JobProfile';
import { ContactRequest } from '../models/ContactRequest';

const PASSWORD = 'Demo@12345';
const DOMAIN_RE = /@demo\.local$/;

interface Cand {
  name: string;
  email: string;
  file: string;
  domain: string;
  conf: number;
  skills: string[];
  completeness: number;
  consent: boolean;
}

const CANDIDATES: Cand[] = [
  { name: 'Aarav Mehta', email: 'aarav@demo.local', file: 'aarav_frontend.pdf', domain: 'Frontend', conf: 0.91,
    skills: ['react', 'typescript', 'javascript', 'tailwind css', 'git', 'rest api'], completeness: 88, consent: true },
  { name: 'Diya Nair', email: 'diya@demo.local', file: 'diya_backend.pdf', domain: 'Backend', conf: 0.86,
    skills: ['node.js', 'express', 'mongodb', 'sql', 'docker', 'git', 'rest api'], completeness: 82, consent: true },
  { name: 'Kabir Singh', email: 'kabir@demo.local', file: 'kabir_datascience.docx', domain: 'Data Science and ML', conf: 0.88,
    skills: ['python', 'pandas', 'numpy', 'scikit-learn', 'machine learning', 'sql'], completeness: 79, consent: false },
];

// Admin-uploaded resumes that nobody has claimed yet (used to demo the invite link).
const UNCLAIMED = [
  { file: 'unclaimed_devops.pdf', domain: 'DevOps and Cloud', conf: 0.84, skills: ['docker', 'kubernetes', 'aws', 'linux', 'ci/cd', 'terraform'], status: 'ready' as const },
  { file: 'unclaimed_ambiguous.txt', domain: 'Other', conf: 0.31, skills: ['python', 'excel'], status: 'needs_review' as const },
];

const resumeDoc = (c: { file: string; domain: string; conf: number; skills: string[]; completeness?: number }) => ({
  originalName: c.file,
  storedName: `seed-${crypto.randomUUID()}.txt`,
  skills: c.skills,
  completeness: c.completeness ?? 70,
  domains: [{ name: c.domain, confidence: c.conf }],
  primaryDomain: c.domain,
  primaryConfidence: c.conf,
});

const main = async () => {
  await connectDB();
  const hash = await bcrypt.hash(PASSWORD, 10);

  // 1. clean old demo data
  const old = await User.find({ email: DOMAIN_RE }).select('_id');
  const ids = old.map((u) => u._id);
  await Promise.all([
    ContactRequest.deleteMany({ $or: [{ company: { $in: ids } }, { candidate: { $in: ids } }] }),
    JobProfile.deleteMany({ company: { $in: ids } }),
    Analysis.deleteMany({ owner: { $in: ids } }),
    Resume.deleteMany({ $or: [{ owner: { $in: ids } }, { uploadedBy: { $in: ids } }] }),
  ]);
  await User.deleteMany({ _id: { $in: ids } });

  // 2. users
  const admin = await User.create({ name: 'Demo Admin', email: 'admin@demo.local', passwordHash: hash, role: 'admin' });
  const acme = await User.create({ name: 'Rhea Kapoor', email: 'acme@demo.local', passwordHash: hash, role: 'company', companyName: 'Acme Tech' });
  const globex = await User.create({ name: 'Vikram Rao', email: 'globex@demo.local', passwordHash: hash, role: 'company', companyName: 'Globex Labs' });
  const users = await Promise.all(CANDIDATES.map((c) => User.create({ name: c.name, email: c.email, passwordHash: hash, role: 'candidate' })));

  // 3. candidate resumes
  const resumes = [];
  for (let i = 0; i < CANDIDATES.length; i++) {
    const c = CANDIDATES[i];
    resumes.push(
      await Resume.create({
        ...resumeDoc(c),
        owner: users[i]._id,
        source: 'candidate',
        consent: { shareWithCompanies: c.consent, grantedAt: c.consent ? new Date() : undefined },
      })
    );
  }
  for (const u of UNCLAIMED) {
    await Resume.create({ ...resumeDoc(u), source: 'admin', uploadedBy: admin._id, status: u.status, consent: { shareWithCompanies: false } });
  }

  // 4. one analysis report for the first candidate
  await Analysis.create({
    resume: resumes[0]._id,
    owner: users[0]._id,
    roleId: 'frontend-developer',
    targetRole: 'Frontend Developer',
    coveragePercent: 75,
    matchedSkills: ['react', 'typescript', 'javascript', 'git'],
    missingSkills: ['testing', 'responsive design'],
    completenessScore: 88,
    suggestions: ['Add a short projects section with links.', 'Mention automated testing experience.'],
  });

  // 5. job profiles
  const jobFront = await JobProfile.create({
    company: acme._id, title: 'Frontend Developer', domain: 'Frontend',
    requiredSkills: ['react', 'typescript', 'javascript'], niceToHaveSkills: ['tailwind css', 'git'],
    description: 'Build the customer dashboard.',
  });
  await JobProfile.create({
    company: globex._id, title: 'Backend Developer', domain: 'Backend',
    requiredSkills: ['node.js', 'mongodb', 'rest api'], niceToHaveSkills: ['docker'],
    description: 'Own the API and data layer.',
  });

  // 6. contact requests: one pending (Diya) and one accepted (Aarav)
  await ContactRequest.create({
    job: jobFront._id, company: acme._id, resume: resumes[0]._id, candidate: users[0]._id,
    message: 'We liked your React profile and would like to talk.', status: 'accepted', respondedAt: new Date(),
  });
  const jobBack = await JobProfile.findOne({ company: globex._id });
  await ContactRequest.create({
    job: jobBack!._id, company: globex._id, resume: resumes[1]._id, candidate: users[1]._id,
    message: 'Your Node.js and MongoDB skills fit our backend role.', status: 'pending',
  });

  console.log('\nDemo data created. Password for every account: ' + PASSWORD + '\n');
  console.table([
    { role: 'admin', email: 'admin@demo.local' },
    { role: 'company', email: 'acme@demo.local (Acme Tech, has an accepted request)' },
    { role: 'company', email: 'globex@demo.local (Globex Labs)' },
    { role: 'candidate', email: 'aarav@demo.local (consent on, accepted request, 1 report)' },
    { role: 'candidate', email: 'diya@demo.local (consent on, pending request)' },
    { role: 'candidate', email: 'kabir@demo.local (consent off, hidden from companies)' },
  ]);
  console.log('2 unclaimed admin resumes exist (one needs review) for the invite-link demo.');
  void env;
  await disconnectDB();
};

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
