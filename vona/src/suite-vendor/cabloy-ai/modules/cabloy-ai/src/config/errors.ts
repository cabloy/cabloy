export const errors = {
  ChatConfigurationUnavailable: { code: 1001, status: 503 },
  ChatModelIdRequired: { code: 1002, status: 503 },
  ChatProviderConfigurationRequired: { code: 1003, status: 503 },
  ChatProviderCredentialRequired: { code: 1004, status: 503 },
  ChatProviderBaseUrlRequired: { code: 1005, status: 503 },
} as const;
