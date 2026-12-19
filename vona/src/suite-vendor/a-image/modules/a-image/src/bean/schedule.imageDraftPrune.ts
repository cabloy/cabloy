import type { IScheduleExecute } from 'vona-module-a-schedule';

import { BeanBase } from 'vona';
import { Schedule } from 'vona-module-a-schedule';

const PruneBatchLimit = 100;

@Schedule({ repeat: { every: 30 * 60 * 1000 } })
export class ScheduleImageDraftPrune extends BeanBase implements IScheduleExecute {
  async execute() {
    const items = await this.scope.model.image.select({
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
    const results = await Promise.allSettled(
      items.map(item => this.bean.image.expireDraftImage(item.id)),
    );
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        this.$logger.debug('image.draftPrune.failed', { imageId: items[index]!.id });
      }
    });
  }
}
