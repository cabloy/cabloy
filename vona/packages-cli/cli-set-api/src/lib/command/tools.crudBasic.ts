export default {
  bean: 'tools.crudBasic',
  info: {
    version: '5.0.0',
    title: 'Cli: Tools: Crud Basic',
    usage: 'npm run vona :tools:crudBasic resourceName -- [--module=]',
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
        resourceName: {
          type: 'input',
          message: 'resourceName (camelCase, for example book or orderItem)',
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
