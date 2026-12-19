import type { IScheduleExecute } from 'vona-module-a-schedule';

import { BeanBase } from 'vona';
import { Schedule } from 'vona-module-a-schedule';

const PruneBatchLimit = 100;

@Schedule({ repeat: { every: 30 * 60 * 1000 } })
export class ScheduleFileDraftPrune extends BeanBase implements IScheduleExecute {
  async execute() {
    const items = await this.scope.model.file.select({
      columns: ['id'],
      where: {
        status: 'draft',
        draftExpiresAt: {
          _lt_: new Date(),
        },
      },
      orders: [
        ['draftExpiresAt', 'asc'],
        ['id', 'asc'],
      ],
      limit: PruneBatchLimit,
    });
    for (const item of items) {
      try {
        await this.bean.file.expireDraftFile(item.id);
      } catch {
        this.$logger.debug('file.draftPrune.failed', { fileId: item.id });
      }
    }
  }
}
