export default {
  TermsService: '',
  PrivacyPolicy: '',
  DevTermsService: [
    'Development sample only. These are not production Terms of Service.',
    'Use this application to test registration, sign-in, and consent. Use test accounts and sample data only; do not enter real credentials or confidential information.',
  ].join('\n\n'),
  DevPrivacyPolicy: [
    'Development sample only. This is not a production Privacy Policy.',
    'The test flow uses your test account and records the document revision you accepted. Use a test email address and do not submit real personal information.',
  ].join('\n\n'),
  TestTermsService: 'Fixture terms for the managed browser test.',
  TestPrivacyPolicy: 'Fixture privacy statement for the managed browser test.',
};
