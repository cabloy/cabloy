import {
  chatImageReceiptSchema,
  imageSkillName,
  prepareImageToolName,
  stageImageReplacementToolName,
  uploadImageToolName,
} from 'vona-module-cabloy-ai/testing';
import { z } from 'zod';

export const studentCreateToolName = 'training-student_student_create';
export const studentViewToolName = 'training-student_student_view';
export const studentUpdateToolName = 'training-student_student_update';
export const mutationSkill = 'cabloy-mcp-mutations';
export const studentImageNamePrompt = '请新建学生，姓名叫Kevin';
export const studentImageFieldsPrompt = '手机号111111111111，培训级别是基础班，请使用这张照片。';
export const studentImageScene = 'training-student:studentImage';
export const imageReplacementMobile = '00000121234';
export const imageReplacePromptPattern =
  /^\[chat-image-replace\] Replace the Student photo for id ([1-9]\d{0,19})\.(?: \[(wrong-target ([1-9]\d{0,19})|wrong-field|invalid-stage-args|early-view|early-stage|incomplete-detail|prepare-ordering)\])?$/;
export const imageReplacePrompt = (id: string | number | bigint) =>
  `[chat-image-replace] Replace the Student photo for id ${id}.`;
export const imageReplacedAnswer = 'Student photo replaced.';
export const imageReplacementUnverifiedAnswer =
  'Image uploaded; Student update acknowledged, but the replacement could not be verified.';
export const imageStudentArgs = { name: 'Kevin', mobile: '111111111111', level: 1 } as const;

export const maskedMobile = z.string().regex(/^\d{3}\*{4}\d+$/);
export const imageId = chatImageReceiptSchema.shape.result.shape.id;
export const studentImageInput = z.strictObject({
  name: z.literal(imageStudentArgs.name),
  mobile: z.literal(imageStudentArgs.mobile),
  level: z.literal(imageStudentArgs.level),
  imageId: imageId,
});
export const studentInput = z.strictObject({
  name: z.string().regex(/^Synthetic Student [A-Za-z0-9-]{1,64}$/),
  mobile: z.string().regex(/^0000000\d{4}$/),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
const detailSubject = z.object({
  id: imageId,
  deleted: z.literal(false).optional(),
  name: z.string(),
  score: z.number().optional(),
  description: z.string().optional(),
});
const detailRecord = z.object({
  id: imageId,
  deleted: z.literal(false).optional(),
  name: z.string(),
  subjectCount: z.number().int().optional(),
  totalScore: z.number().int().optional(),
  averageScore: z.number().optional(),
  trainingTime: z.iso.datetime().optional(),
  sceneImageIds: z.array(imageId).optional(),
  dossierFileIds: z.array(imageId).optional(),
  description: z.string().optional(),
  trainingRecordSubjects: z.array(detailSubject),
});
const writableStudentDetail = z.object({
  name: z.string(),
  mobile: maskedMobile,
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  content: z.object({ descriptionMarkdown: z.string().optional() }).optional(),
  trainingRecords: z.array(detailRecord),
});
const studentImageUpdateInput = z.strictObject({
  params: z.strictObject({ id: imageId }),
  body: z.strictObject({
    ...writableStudentDetail.shape,
    imageId,
    content: z.strictObject({ descriptionMarkdown: z.string().optional() }).optional(),
    trainingRecords: z.array(
      z.strictObject({
        ...detailRecord.shape,
        trainingRecordSubjects: z.array(z.strictObject(detailSubject.shape)),
      }),
    ),
  }),
});

export function acceptsStudentImageUpdate(args: object, replacementOnly = false) {
  const parsed = studentImageUpdateInput.safeParse(args);
  if (!parsed.success) return false;
  const { name, mobile, level, content, trainingRecords } = parsed.data.body;
  if (
    !replacementOnly &&
    name === imageStudentArgs.name &&
    mobile === '111****11111' &&
    level === imageStudentArgs.level
  ) {
    return (content?.descriptionMarkdown ?? '') === '' && trainingRecords.length === 0;
  }
  if (!replacementOnly && /^Synthetic Student Empty-[a-f0-9]{24}$/.test(name)) {
    return (
      mobile === '000****1234' &&
      level === 1 &&
      content !== undefined &&
      Object.keys(content).length === 0 &&
      trainingRecords.length === 0
    );
  }
  const match = replacementOnly
    ? /^Synthetic Student Image-([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.exec(
        name,
      )
    : /^Synthetic Student Image-([a-f0-9]{24})$/.exec(name);
  return (
    !!match &&
    mobile === '000****1234' &&
    level === 2 &&
    content?.descriptionMarkdown === `# Kept Student notes\n\n${match[1]}` &&
    trainingRecords.length === 1 &&
    trainingRecords[0]!.name === `Image replacement record ${match[1]}` &&
    trainingRecords[0]!.trainingRecordSubjects.length === 1 &&
    trainingRecords[0]!.trainingRecordSubjects[0]!.name === `Image replacement subject ${match[1]}`
  );
}

const nestedStudentPrompt = /^\[student-add-training ([1-9]\d{0,19})\]$/;
const existingTrainingRecord = z.strictObject({
  ...detailRecord.shape,
  name: z.literal('Existing Training'),
  trainingRecordSubjects: z.tuple([
    z.strictObject({ ...detailSubject.shape, name: z.literal('Existing Subject') }),
  ]),
});
const newTrainingRecord = {
  name: 'Full-Stack Development',
  trainingRecordSubjects: [
    { name: 'Backend Development', score: 98 },
    { name: 'Frontend Development', score: 90 },
  ],
} as const;
export const nestedStudentUpdateInput = z.strictObject({
  params: z.strictObject({ id: imageId }),
  body: z.strictObject({
    ...writableStudentDetail.shape,
    name: z.string().regex(/^Synthetic Student Nested-[a-f0-9]{32}$/),
    mobile: z.literal('000****1234'),
    level: z.literal(2),
    content: z.strictObject({ descriptionMarkdown: z.string().optional() }).optional(),
    trainingRecords: z.tuple([
      existingTrainingRecord,
      z.strictObject({
        name: z.literal(newTrainingRecord.name),
        trainingRecordSubjects: z.tuple([
          z.strictObject({ name: z.literal('Backend Development'), score: z.literal(98) }),
          z.strictObject({ name: z.literal('Frontend Development'), score: z.literal(90) }),
        ]),
      }),
    ]),
  }),
});

export function parseNestedStudentPrompt(text: string): string | undefined {
  return nestedStudentPrompt.exec(text)?.[1];
}

export function parseNestedStudentUpdateDetail(detail: unknown) {
  const { id, ...body } = writableStudentDetail.extend({ id: imageId }).parse(detail);
  return { id, body };
}

export const nestedStudentExpectedTraining = newTrainingRecord;
export const studentImageToolNames = {
  imageSkillName,
  prepareImageToolName,
  stageImageReplacementToolName,
  uploadImageToolName,
} as const;
