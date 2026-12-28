export default {
  bean: 'create.test',
  info: {
    version: '5.0.0',
    title: 'Cli: Create Test',
    usage: 'npm run vona :create:test name -- [--module=]',
  },
  options: {
    module: {
      description: 'module name',
      type: 'string',
    },
  },
  groups: {
    default: {
      questions: {
        name: {
          type: 'input',
          message: 'name (camelCase, optionally under a relative directory)',
          initial: {
            expression: 'arg0',
          },
          required: true,
        },
        module: {
          type: 'input',
          message: 'module name',
          required: true,
        },
      },
    },
  },
};
