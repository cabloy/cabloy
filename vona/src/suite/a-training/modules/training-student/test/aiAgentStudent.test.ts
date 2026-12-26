import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  acceptsStudentImageUpdate,
  imageId,
  nestedStudentExpectedTraining,
  parseNestedStudentPrompt,
  studentImageInput,
  studentInput,
} from 'vona-module-training-student/testing';

void describe('training-student AI fixture contract', () => {
  void it('accepts the owning student mutation shapes', () => {
    assert.equal(
      studentInput.safeParse({ name: 'Synthetic Student Kevin', mobile: '00000001234', level: 1 })
        .success,
      true,
    );
    assert.equal(
      studentImageInput.safeParse({
        name: 'Kevin',
        mobile: '111111111111',
        level: 1,
        imageId: imageId.parse('1'),
      }).success,
      true,
    );
  });

  void it('keeps nested training prompt parsing and expected child data local', () => {
    assert.equal(parseNestedStudentPrompt('[student-add-training 42]'), '42');
    assert.equal(parseNestedStudentPrompt('[student-add-training invalid]'), undefined);
    assert.deepEqual(nestedStudentExpectedTraining, {
      name: 'Full-Stack Development',
      trainingRecordSubjects: [
        { name: 'Backend Development', score: 98 },
        { name: 'Frontend Development', score: 90 },
      ],
    });
  });

  void it('accepts the exact masked student update projection', () => {
    const id = '1';
    assert.equal(
      acceptsStudentImageUpdate({
        params: { id },
        body: {
          name: 'Synthetic Student Image-0123456789abcdef01234567',
          mobile: '000****1234',
          level: 2,
          imageId: id,
          content: { descriptionMarkdown: '# Kept Student notes\n\n0123456789abcdef01234567' },
          trainingRecords: [
            {
              id,
              name: 'Image replacement record 0123456789abcdef01234567',
              trainingRecordSubjects: [
                { id, name: 'Image replacement subject 0123456789abcdef01234567' },
              ],
            },
          ],
        },
      }),
      true,
    );
  });
});
