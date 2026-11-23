import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules includes global default deny and covers every blueprint collection', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8'));

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

  const collectionMatches = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of new Set(collectionMatches)) {
    assert.ok(
      rules.includes(`match /${col}/`),
      `firestore.rules must explicitly define match block for collection /${col}`
    );
  }
});

test('firestore.rules enforces email_verified on admin email check and PII isolation on users', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow list: if isAdmin\(\);/);
});

test('firestore.rules prevents self-escalation to admin and locks completed workouts for athletes', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /incoming\(\)\.role in \['trainer', 'athlete'\]/);
  assert.match(rules, /existing\(\)\.status != 'completed'/);
  assert.match(rules, /isValidWorkoutPlan\(incoming\(\)\)/);
  assert.match(rules, /isValidUserProfile\(incoming\(\), userId\)/);
});

test('firestore.rules secures notifications and custom library exercises', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /match \/notifications\/\{notificationId\}[\s\S]*?resource\.data\.recipientId == request\.auth\.uid/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['read', 'updatedAt'\]\)/);
  assert.match(rules, /match \/exercises\/\{exerciseId\}[\s\S]*?isValidLibraryExercise\(incoming\(\)\)/);
});

