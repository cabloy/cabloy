import type { IComponentOptions } from 'zova';
import type { ControllerFormField, IFormFieldComponentOptions } from 'zova-module-a-form';
import type { IResourceFormFieldOptionsBase } from 'zova-module-a-openapi';

import { BeanControllerBase, uuid } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZFormField } from 'zova-module-a-form';
import { ZButton } from 'zova-module-basic-button';

import type { components, operations } from '../../api/openapi/types.ts';

type MatrixUpdate = NonNullable<
  components['schemas']['commerce-catalog.dto.productUpdate']['skuMatrixForm']
>;
type ProductView = NonNullable<
  operations['CommerceCatalogProduct_view']['responses'][200]['content']['application/json']['data']
>;
type MatrixView = ProductView['skuMatrix'];
type Dimensions = MatrixUpdate['dimensions'];
type SkuRow = MatrixUpdate['items'][number];
type Lifecycle = SkuRow['lifecycle'];

const maxDimensions = 4;
const maxValues = 25;
const maxCombinations = 100;
const maxQuantity = 2_147_483_647;
const lifecycleOptions: Record<Lifecycle, Lifecycle[]> = {
  draft: ['draft', 'active', 'archived'],
  active: ['active', 'inactive', 'archived'],
  inactive: ['inactive', 'active', 'archived'],
  archived: ['archived'],
};

function newKey() {
  return uuid().replaceAll('-', '');
}

function combinations(dimensions: Dimensions) {
  const tuples = dimensions.reduce<{ dimension: string; value: string; label: string }[][]>(
    (rows, dimension) =>
      rows.flatMap(row =>
        dimension.values.map(value => [
          ...row,
          { dimension: dimension.key, value: value.key, label: value.label },
        ]),
      ),
    [[]],
  );
  return tuples.map(tuple => ({
    key: JSON.stringify(tuple.map(item => [item.dimension, item.value]).sort()),
    labels: tuple.map(item => item.label),
  }));
}

function removedRows(baseline: MatrixView, draft: MatrixUpdate) {
  const ids = new Set(draft.items.flatMap(row => (row.id === undefined ? [] : [String(row.id)])));
  return baseline.items.filter(row => !ids.has(String(row.id)));
}

function writeRow(
  key: string,
  row?: Pick<SkuRow, 'id' | 'code' | 'priceCents' | 'lifecycle'>,
): SkuRow {
  return row
    ? { key, id: row.id, code: row.code, priceCents: row.priceCents, lifecycle: row.lifecycle }
    : { key, code: `SKU-${newKey()}`, priceCents: 0, lifecycle: 'draft' };
}

function numberInput(event: Event) {
  const input = event.target as HTMLInputElement;
  // Preserve an incomplete number as invalid in the bound form rather than turning a blank into 0.
  return Number.isNaN(input.valueAsNumber) ? -1 : input.valueAsNumber;
}

export interface IResourceFormFieldSkuMatrixOptions extends IResourceFormFieldOptionsBase {}

export interface ControllerFormFieldSkuMatrixProps extends IFormFieldComponentOptions {
  options?: IResourceFormFieldSkuMatrixOptions;
}

declare module 'zova-module-a-openapi' {
  export interface IResourceFormFieldRecord {
    'commerce-catalog:formFieldSkuMatrix'?: IResourceFormFieldSkuMatrixOptions;
  }
}

@Controller()
export class ControllerFormFieldSkuMatrix extends BeanControllerBase {
  static $propsDefault = {};
  static $componentOptions: IComponentOptions = { inheritAttrs: false };

  private _validators: NonNullable<ControllerFormFieldSkuMatrixProps['sys']>['validators'];

  protected async __init__() {
    // A new validator identity would make ZFormField reset the draft on render.
    this._validators = {
      onSubmit: ({ value, fieldApi }) =>
        this._validate(
          (fieldApi.form.state.values as { skuMatrix?: MatrixView }).skuMatrix,
          value as MatrixUpdate | undefined,
        ),
    };
  }

  protected render() {
    const props = this.$props as ControllerFormFieldSkuMatrixProps;
    return (
      <ZFormField
        {...props}
        sys={{
          ...props.sys,
          validators: {
            ...props.sys?.validators,
            ...this._validators,
          },
        }}
        slotDefault={({ propsBucket }, field) => {
          // The field value is the editable skuMatrixForm draft. The read-only
          // skuMatrix baseline lives beside it in the same Resource form.
          const baseline = (field.$$form.formState.values as { skuMatrix?: MatrixView }).skuMatrix;
          // Read the TanStack field selector directly so changes made through
          // ControllerFormField.setValue() are a render dependency.
          const draft = field.field.state.value as MatrixUpdate | undefined;
          return (
            <div class="space-y-4" data-testid="commerce-variant-matrix">
              {baseline && !propsBucket.readonly && this._renderEditor(baseline, draft, field)}
            </div>
          );
        }}
      />
    );
  }

  private _validate(baseline?: MatrixView, draft?: MatrixUpdate) {
    if (!baseline || !draft) return;
    const locale = this.scope.locale;
    if (draft.revision !== baseline.revision) return locale.MatrixChanged();
    if (
      draft.dimensions.some(
        dimension => !dimension.label.trim() || dimension.values.some(value => !value.label.trim()),
      )
    ) {
      return locale.MatrixLabelsRequired();
    }
    const codes = draft.items.map(row => row.code.trim());
    if (codes.some(code => !code)) return locale.MatrixCodesRequired();
    if (new Set(codes).size !== codes.length) return locale.MatrixCodesUnique();
    const confirmed = new Set((draft.removedSkuIds ?? []).map(String));
    const removed = removedRows(baseline, draft);
    if (removed.some(row => row.reserved > 0)) return locale.MatrixReservedRemoval();
    if (removed.some(row => !confirmed.has(String(row.id)))) return locale.MatrixConfirmRemovals();
    const reserved = new Map(baseline.items.map(row => [String(row.id), row.reserved]));
    if (
      draft.items.some(
        row => row.stock && row.stock.targetOnHand < (reserved.get(String(row.id)) ?? 0),
      )
    ) {
      return locale.MatrixStockBelowReserved();
    }
  }

  private _renderEditor(
    baseline: MatrixView,
    draft: MatrixUpdate | undefined,
    field: ControllerFormField,
  ) {
    const locale = this.scope.locale;
    const setValue = (value?: MatrixUpdate) => field.setValue(value);
    if (!baseline.configured && !draft) {
      return (
        <>
          <p>{locale.MatrixUnconfigured()}</p>
          {!!baseline.items.length && (
            <p>
              {locale.MatrixMapExisting()} {baseline.items.map(row => row.code).join(', ')}
            </p>
          )}
          <ZButton
            class="btn btn-sm"
            data-testid="matrix-configure"
            onPerform={() => {
              this.$logger.debug('product.skuMatrix.editor configured');
              setValue({ revision: baseline.revision, dimensions: [], items: [writeRow('[]')] });
            }}
          >
            {locale.MatrixConfigure()}
          </ZButton>
        </>
      );
    }
    const current = draft ?? {
      revision: baseline.revision,
      dimensions: baseline.dimensions,
      items: baseline.items.flatMap(row => (row.key == null ? [] : [writeRow(row.key, row)])),
    };
    const rows = combinations(current.dimensions);
    const byKey = new Map(current.items.map(row => [row.key, row]));
    const byId = new Map(baseline.items.map(row => [String(row.id), row]));
    const assigned = new Set(current.items.map(row => String(row.id)));
    const unmapped = baseline.items.filter(row => row.key == null);
    const removed = removedRows(baseline, current);
    const confirmed = new Set((current.removedSkuIds ?? []).map(String));
    const save = (next: MatrixUpdate) => {
      const removedSkuIds = removedRows(baseline, next)
        .filter(row => confirmed.has(String(row.id)))
        .map(row => row.id);
      setValue({ ...next, removedSkuIds });
    };
    const updateDimensions = (dimensions: Dimensions) => {
      const baseKeys = new Map(
        baseline.items.flatMap(row => (row.key == null ? [] : [[row.key, row]])),
      );
      const items = combinations(dimensions).map(
        ({ key }) => byKey.get(key) ?? writeRow(key, baseKeys.get(key)),
      );
      save({ ...current, dimensions, items });
    };
    const updateRow = (row: SkuRow) =>
      save({ ...current, items: current.items.map(item => (item.key === row.key ? row : item)) });
    const stale = current.revision !== baseline.revision;
    return (
      <>
        <p class="text-sm text-base-content/70">
          {locale.MatrixLimits(maxDimensions, maxValues, maxCombinations)}
        </p>
        {stale && (
          <p role="alert" class="text-error">
            {locale.MatrixChanged()}
          </p>
        )}
        {draft && (
          <ZButton class="btn btn-ghost btn-sm" onPerform={() => setValue()}>
            {locale.MatrixDiscard()}
          </ZButton>
        )}
        {current.dimensions.map((dimension, index) => {
          const updateDimension = (next: Dimensions[number]) =>
            updateDimensions(current.dimensions.map((item, i) => (i === index ? next : item)));
          const updateValues = (values: Dimensions[number]['values']) =>
            updateDimension({ ...dimension, values });
          const canAddValue =
            dimension.values.length < maxValues &&
            (rows.length / dimension.values.length) * (dimension.values.length + 1) <=
              maxCombinations;
          return (
            <fieldset
              key={dimension.key}
              class="rounded-box border border-base-300 p-3"
              data-testid="matrix-dimension"
            >
              <legend class="px-1 text-sm font-medium">{locale.MatrixDimension(index + 1)}</legend>
              <div class="flex flex-wrap items-center gap-2">
                <input
                  class="input input-sm"
                  aria-label={locale.MatrixDimension(index + 1)}
                  maxlength={100}
                  data-testid="matrix-dimension-label"
                  value={dimension.label}
                  onInput={event =>
                    updateDimension({
                      ...dimension,
                      label: (event.target as HTMLInputElement).value,
                    })
                  }
                />
                <ZButton
                  class="btn btn-ghost btn-sm"
                  data-testid="matrix-remove-dimension"
                  onPerform={() =>
                    updateDimensions(current.dimensions.filter(item => item.key !== dimension.key))
                  }
                >
                  {locale.MatrixRemoveDimension()}
                </ZButton>
              </div>
              <div class="mt-2 flex flex-wrap gap-2">
                {dimension.values.map((value, valueIndex) => (
                  <div key={value.key} class="flex flex-wrap gap-1" data-testid="matrix-value">
                    <input
                      class="input input-sm w-32"
                      aria-label={locale.MatrixValue(valueIndex + 1)}
                      maxlength={255}
                      data-testid="matrix-value-label"
                      value={value.label}
                      onInput={event =>
                        updateValues(
                          dimension.values.map(item =>
                            item.key === value.key
                              ? { ...item, label: (event.target as HTMLInputElement).value }
                              : item,
                          ),
                        )
                      }
                    />
                    <ZButton
                      class="btn btn-ghost btn-sm"
                      data-testid="matrix-remove-value"
                      disabled={dimension.values.length === 1}
                      onPerform={() =>
                        updateValues(dimension.values.filter(item => item.key !== value.key))
                      }
                    >
                      {locale.MatrixRemoveValue()}
                    </ZButton>
                  </div>
                ))}
                <ZButton
                  class="btn btn-sm"
                  data-testid="matrix-add-value"
                  disabled={!canAddValue}
                  onPerform={() =>
                    updateValues([...dimension.values, { key: newKey(), label: '' }])
                  }
                >
                  {locale.MatrixAddValue()}
                </ZButton>
              </div>
            </fieldset>
          );
        })}
        <ZButton
          class="btn btn-sm"
          data-testid="matrix-add-dimension"
          disabled={current.dimensions.length >= maxDimensions}
          onPerform={() =>
            updateDimensions([
              ...current.dimensions,
              { key: newKey(), label: '', values: [{ key: newKey(), label: '' }] },
            ])
          }
        >
          {locale.MatrixAddDimension()}
        </ZButton>
        {!!unmapped.length && <p class="text-sm">{locale.MatrixMapExisting()}</p>}
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead>
              <tr>
                <th>{locale.MatrixCombination()}</th>
                <th>{locale.MatrixCode()}</th>
                <th>{locale.MatrixPrice()}</th>
                <th>{locale.MatrixLifecycle()}</th>
                <th>{locale.MatrixOnHand()}</th>
                <th>{locale.MatrixReserved()}</th>
                <th>{locale.MatrixAvailable()}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, labels }) => {
                const row = byKey.get(key);
                if (!row) return null;
                const persisted = byId.get(String(row.id));
                const onHand = row.stock?.targetOnHand ?? persisted?.onHand ?? 0;
                const originalOnHand = row.stock?.expectedOnHand ?? persisted?.onHand ?? 0;
                return (
                  <tr key={key} data-testid="matrix-sku-row">
                    <th scope="row">
                      <span>
                        {labels.length
                          ? labels.map(label => label || '—').join(' / ')
                          : locale.MatrixDefault()}
                      </span>
                      {!!unmapped.length && (
                        <select
                          class="select select-sm mt-1"
                          aria-label={locale.MatrixMapSku()}
                          data-testid="matrix-map-sku"
                          value={row.id === undefined ? '' : String(row.id)}
                          onChange={event => {
                            const id = (event.target as HTMLSelectElement).value;
                            updateRow(writeRow(key, byId.get(id)));
                          }}
                        >
                          <option value="">{locale.MatrixNewSku()}</option>
                          {unmapped
                            .filter(
                              item =>
                                String(item.id) === String(row.id) ||
                                !assigned.has(String(item.id)),
                            )
                            .map(item => (
                              <option key={String(item.id)} value={String(item.id)}>
                                {item.code}
                              </option>
                            ))}
                        </select>
                      )}
                    </th>
                    <td>
                      <input
                        class="input input-sm min-w-40"
                        aria-label={locale.MatrixCode()}
                        maxlength={100}
                        data-testid="matrix-sku-code"
                        value={row.code}
                        onInput={event =>
                          updateRow({ ...row, code: (event.target as HTMLInputElement).value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        class="input input-sm w-28"
                        aria-label={locale.MatrixPrice()}
                        type="number"
                        min={0}
                        max={maxQuantity}
                        step={1}
                        data-testid="matrix-sku-price"
                        value={row.priceCents < 0 ? '' : row.priceCents}
                        onInput={event => updateRow({ ...row, priceCents: numberInput(event) })}
                      />
                    </td>
                    <td>
                      <select
                        class="select select-sm"
                        aria-label={locale.MatrixLifecycle()}
                        value={row.lifecycle}
                        data-testid="matrix-sku-lifecycle"
                        onChange={event =>
                          updateRow({
                            ...row,
                            lifecycle: (event.target as HTMLSelectElement).value as Lifecycle,
                          })
                        }
                      >
                        {(persisted
                          ? lifecycleOptions[persisted.lifecycle]
                          : (Object.keys(lifecycleOptions) as Lifecycle[])
                        ).map(state => (
                          <option key={state} value={state}>
                            {this._lifecycleLabel(state)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        class="input input-sm w-28"
                        aria-label={locale.MatrixOnHand()}
                        type="number"
                        min={persisted?.reserved ?? 0}
                        max={maxQuantity}
                        step={1}
                        data-testid="matrix-sku-stock"
                        value={onHand < 0 ? '' : onHand}
                        onInput={event => {
                          const targetOnHand = numberInput(event);
                          const stock =
                            targetOnHand === originalOnHand
                              ? undefined
                              : { expectedOnHand: originalOnHand, targetOnHand };
                          updateRow({ ...row, stock });
                        }}
                      />
                    </td>
                    <td>{persisted?.reserved ?? 0}</td>
                    <td>{persisted?.available ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!!removed.length && (
          <fieldset class="rounded-box border border-warning p-3">
            <legend class="px-1 font-medium">{locale.MatrixConfirmRemovals()}</legend>
            {removed.map(row => (
              <label key={String(row.id)} class="flex items-center gap-2 py-1">
                <input
                  class="checkbox checkbox-sm"
                  type="checkbox"
                  data-testid="matrix-confirm-removal"
                  disabled={row.reserved > 0}
                  checked={confirmed.has(String(row.id))}
                  onChange={event => {
                    if ((event.target as HTMLInputElement).checked) confirmed.add(String(row.id));
                    else confirmed.delete(String(row.id));
                    save(current);
                  }}
                />
                <span>
                  {row.code} —{' '}
                  {row.reserved > 0
                    ? locale.MatrixReservedRemoval()
                    : locale.MatrixRemoveStock(row.onHand)}
                </span>
              </label>
            ))}
          </fieldset>
        )}
      </>
    );
  }

  private _lifecycleLabel(state: Lifecycle) {
    const locale = this.scope.locale;
    switch (state) {
      case 'draft':
        return locale.MatrixDraft();
      case 'active':
        return locale.MatrixActive();
      case 'inactive':
        return locale.MatrixInactive();
      case 'archived':
        return locale.MatrixArchived();
    }
  }
}
