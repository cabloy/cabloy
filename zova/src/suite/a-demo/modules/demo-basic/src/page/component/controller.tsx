import type { InputHTMLAttributes } from 'vue';
import type { ControllerForm } from 'zova-module-a-form';

import { Badge } from 'components/ui/badge';
import { Button, buttonVariants } from 'components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from 'components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from 'components/ui/dialog';
import { Input } from 'components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from 'components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'components/ui/select';
import { Primitive } from 'reka-ui';
import { markRaw, ref } from 'vue';
import { z } from 'zod';
import { BeanControllerPageBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZForm, ZFormField, ZFormFieldPreset } from 'zova-module-a-form';
import { ZButton } from 'zova-module-basic-button';
import { ZSelect } from 'zova-module-basic-select';
import { ZPage } from 'zova-module-home-base';

import { ZCard } from '../../.metadata/index.ts';

interface PocFormData {
  name: string;
  quantity: number;
  dtoInput: string;
  dtoQuantity: number;
}

@Controller()
export class ControllerPageComponent extends BeanControllerPageBase {
  resetTime: Date = new Date();
  dialogOpen = false;
  secondDialogOpen = false;
  popoverOpen = false;
  submittedName = '';
  formData: PocFormData = { name: '', quantity: 1, dtoInput: '', dtoQuantity: 1 };
  formController?: ControllerForm<PocFormData>;
  cardControllerReady = false;
  cardResetCount = 0;
  cardHeader: string | undefined = 'Runtime props Card';
  buttonControllerReady = false;
  selectProbeValue = 'a';
  selectProbeChangeCount = 0;
  selectProbeBlurCount = 0;
  selectProbeCallbackValue = 'pending';
  dtoSelectCallbackValue = 'pending';
  dtoSelectCallbackCount = 0;
  dtoInputObservedValue = '';
  dtoInputInputCount = 0;
  dtoInputBlurCount = 0;
  inputBlurCount = 0;
  quantityBlurCount = 0;
  rekaPrimitiveRefReady = false;
  rekaPrimitiveObjectRef = markRaw({ ref: ref<HTMLElement | null>(null) });
  rekaPrimitiveAsChildRef = markRaw({ ref: ref<HTMLElement | null>(null) });
  rekaPopoverContentRefReady = false;
  rekaPopoverContentObjectRef = markRaw({ ref: ref<HTMLElement | null>(null) });

  private _focusDialogTitle(event: Event) {
    if (!(event.target instanceof HTMLElement)) return;
    const title = event.target.querySelector<HTMLElement>(
      '[data-slot="dialog-title"][tabindex="-1"]',
    );
    if (!title) return;
    event.preventDefault();
    title.focus();
  }

  protected render() {
    return (
      <ZPage>
        <div class="shadcn-poc-stack" data-testid="shadcn-poc">
          <div data-testid="zova-card-attrs-probe">
            <ZCard
              {...({
                unknownObject: { value: 'must-not-reach-dom' },
                unknownFunction: () => 'must-not-reach-dom',
              } as any)}
              header={this.cardHeader}
              onReset={() => {
                this.cardResetCount += 1;
              }}
              slotHeader={() => <span data-testid="zova-card-slot-header">declared slot</span>}
              slotFooter={() => <span data-testid="zova-card-slot-footer">declared footer</span>}
              id="zova-card-attrs-probe-root"
              role="region"
              aria-label="Zova Card attrs probe"
              data-probe="zova-card-attrs-probe"
              class="zova-card-attrs-probe-root"
              style={{ outline: '1px solid transparent' }}
              controllerRef={() => {
                this.cardControllerReady = true;
              }}
            />
            <span data-testid="zova-card-controller-state">
              {this.cardControllerReady ? 'ready' : 'pending'}
            </span>
            <span data-testid="zova-card-reset-count">{this.cardResetCount}</span>
            <ZButton
              data-testid="zova-card-update-header"
              onPerform={() => {
                this.cardHeader =
                  this.cardHeader === 'Runtime props Card'
                    ? 'Updated Card'
                    : this.cardHeader === 'Updated Card'
                      ? undefined
                      : 'Runtime props Card';
              }}
            >
              更新 Card props
            </ZButton>
            <ZButton
              {...({
                unknownButtonObject: { value: 'button-must-not-reach-dom' },
                unknownButtonFunction: () => 'button-must-not-reach-dom',
              } as any)}
              id="zova-button-runtime-probe"
              data-testid="zova-button-runtime-probe"
              aria-label="Zova Button runtime probe"
              type="button"
              class="zova-button-runtime-probe"
              style={{ outline: '1px solid transparent' }}
              onClick={() => {
                this.cardResetCount += 10;
              }}
              controllerRef={() => {
                this.buttonControllerReady = true;
              }}
            >
              Button runtime probe
            </ZButton>
            <span data-testid="zova-button-controller-state">
              {this.buttonControllerReady ? 'ready' : 'pending'}
            </span>
            <ZButton data-testid="zova-button-loading-probe" loading>
              Loading runtime probe
            </ZButton>
            <ZSelect
              id="zova-select-runtime-probe"
              data-testid="zova-select-runtime-probe"
              aria-label="Zova Select runtime probe"
              class="zova-select-runtime-probe"
              style={{ outline: '1px solid transparent' }}
              items={[
                { value: 'a', title: 'Option A' },
                { value: 'b', title: 'Option B' },
              ]}
              modelValue={this.selectProbeValue}
              onUpdate:modelValue={value => {
                this.selectProbeValue = value;
              }}
              onChange={() => {
                this.selectProbeChangeCount += 1;
                this.selectProbeCallbackValue = this.selectProbeValue;
              }}
              onBlur={() => {
                this.selectProbeBlurCount += 1;
              }}
            />
            <span data-testid="zova-select-runtime-state">
              {`${this.selectProbeValue}:${this.selectProbeChangeCount}:${this.selectProbeBlurCount}:${this.selectProbeCallbackValue}`}
            </span>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>shadcn-vue 共存 POC</CardTitle>
            </CardHeader>
            <CardContent class="space-y-3">
              <p class="text-muted-foreground">
                组件只负责视觉与原生交互；Zova Controller、ZForm、ZFormField 和 ZButton
                继续拥有行为状态。
              </p>
              <div class="shadcn-poc-row">
                <Badge>Card / Badge</Badge>
                <span class="text-muted-foreground">
                  品牌主题由 data-theme 选择，明暗主题由 dark class 选择
                </span>
              </div>
            </CardContent>
            <CardFooter class="justify-end gap-3">
              <ZButton
                class={buttonVariants({ variant: 'outline' })}
                onPerform={() => {
                  this.resetTime = new Date();
                }}
              >
                使用 ZButton 重置
              </ZButton>
              <span class="text-muted-foreground">{this.resetTime.toLocaleTimeString()}</span>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Foundation variants</CardTitle>
            </CardHeader>
            <CardContent class="shadcn-poc-row" data-testid="shadcn-poc-foundation">
              <Button variant="default" data-testid="shadcn-poc-button-default">
                Default
              </Button>
              <Button variant="secondary" data-testid="shadcn-poc-button-secondary">
                Secondary
              </Button>
              <Button variant="outline" data-testid="shadcn-poc-button-outline">
                Outline
              </Button>
              <Button variant="destructive" data-testid="shadcn-poc-button-destructive">
                Destructive
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Theme matrix</CardTitle>
            </CardHeader>
            <CardContent class="space-y-3" data-testid="shadcn-poc-theme-matrix">
              <div class="shadcn-poc-row">
                <label class="shadcn-poc-theme-control">
                  <span>Dark mode</span>
                  <select
                    aria-label="POC dark mode"
                    class="rounded-md border border-input px-3 py-2"
                    onChange={event => {
                      const value = (event.target as HTMLSelectElement).value;
                      this.$theme.darkMode = value === 'auto' ? value : value === 'true';
                    }}
                  >
                    <option value="false" selected={this.$theme.darkMode === false}>
                      Light
                    </option>
                    <option value="true" selected={this.$theme.darkMode === true}>
                      Dark
                    </option>
                    <option value="auto" selected={this.$theme.darkMode === 'auto'}>
                      Auto
                    </option>
                  </select>
                </label>
                <label class="shadcn-poc-theme-control">
                  <span>Theme</span>
                  <select
                    aria-label="POC theme"
                    class="rounded-md border border-input px-3 py-2"
                    onChange={event => {
                      this.$theme.name = (event.target as HTMLSelectElement).value as any;
                    }}
                  >
                    <option
                      value="home-theme:default"
                      selected={this.$theme.name === 'home-theme:default'}
                    >
                      Default
                    </option>
                    <option
                      value="home-theme:orange"
                      selected={this.$theme.name === 'home-theme:orange'}
                    >
                      Orange
                    </option>
                  </select>
                </label>
              </div>
              <p class="text-muted-foreground" data-testid="shadcn-poc-theme-state">
                {`theme=${String(this.$theme.name)}; dark=${String(this.$theme.dark)}`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>ZFormField 绑定</CardTitle>
            </CardHeader>
            <CardContent class="space-y-3">
              <ZForm<PocFormData>
                controllerRef={ref => {
                  this.formController = ref;
                }}
                data={this.formData}
                zodSchema={z.object({
                  name: z.string().min(3, '至少输入 3 个字符'),
                  quantity: z.number().int().min(1).max(10),
                  dtoInput: z.string(),
                  dtoQuantity: z.number().int().min(1).max(10),
                })}
                onSubmitData={({ value }) => {
                  this.submittedName = value.name;
                  this.formData = value;
                }}
                slotFooter={form => (
                  <div class="shadcn-poc-row justify-end">
                    <ZButton
                      type="submit"
                      class={buttonVariants()}
                      disabled={form.formState.isSubmitting}
                    >
                      {form.formState.isSubmitting ? '提交中…' : '提交 ZForm'}
                    </ZButton>
                  </div>
                )}
              >
                <ZFormField
                  name="name"
                  slotDefault={({ props }, field) => (
                    <Input
                      {...({
                        ...props,
                        placeholder: '输入至少 3 个字符',
                      } satisfies InputHTMLAttributes)}
                      modelValue={field.field.state.value as string}
                      onUpdate:modelValue={value => {
                        field.setValue(value);
                      }}
                      onBlur={() => {
                        field.handleBlur();
                        this.inputBlurCount += 1;
                      }}
                      data-testid="shadcn-poc-input"
                      data-blur-count={this.inputBlurCount}
                    ></Input>
                  )}
                ></ZFormField>
                <ZFormFieldPreset
                  name="dtoInput"
                  render="basic-input:formFieldInput"
                  options={
                    {
                      'type': 'password',
                      'placeholder': 'DTO password input',
                      'autocomplete': 'new-password',
                      'maxlength': 20,
                      'value': 'DTO configured value',
                      'aria-label': 'DTO password input',
                      'data-testid': 'dto-form-field-input',
                      'onInput': (event: Event) => {
                        this.dtoInputInputCount += 1;
                        this.dtoInputObservedValue = (event.target as HTMLInputElement).value;
                      },
                      'onBlur': () => {
                        this.dtoInputBlurCount += 1;
                      },
                    } as any
                  }
                ></ZFormFieldPreset>
                <span data-testid="dto-form-field-input-state">
                  {`${this.dtoInputObservedValue}:${this.dtoInputInputCount}:${this.dtoInputBlurCount}:${String(this.formController?.formState.values.dtoInput ?? '')}`}
                </span>
                <ZFormFieldPreset
                  name="dtoQuantity"
                  render="basic-select:formFieldSelect"
                  options={
                    {
                      'items': [
                        { value: 1, title: 'DTO quantity 1' },
                        { value: 2, title: 'DTO quantity 2' },
                      ],
                      'itemValue': 'value',
                      'itemTitle': 'title',
                      'placeholder': 'DTO quantity',
                      'disabled': false,
                      'aria-label': 'DTO quantity',
                      'aria-describedby': 'dto-form-field-select-help',
                      'data-testid': 'dto-form-field-select',
                      'onChange': () => {
                        this.dtoSelectCallbackCount += 1;
                        this.dtoSelectCallbackValue = String(
                          this.formController?.formState.values.dtoQuantity,
                        );
                      },
                    } as any
                  }
                ></ZFormFieldPreset>
                <span id="dto-form-field-select-help">DTO quantity help</span>
                <span data-testid="dto-form-field-select-state">
                  {`${this.dtoSelectCallbackValue}:${this.dtoSelectCallbackCount}`}
                </span>
                <ZFormField
                  name="quantity"
                  slotDefault={({ props }, field) => (
                    <Select
                      name={props.name}
                      disabled={!!props.readonly}
                      modelValue={field.field.state.value as number}
                      onUpdate:modelValue={value => field.setValue(value)}
                    >
                      <SelectTrigger
                        class="w-full"
                        aria-label="数量"
                        onBlur={() => {
                          field.handleBlur();
                          this.quantityBlurCount += 1;
                        }}
                        data-testid="shadcn-poc-select"
                        data-blur-count={this.quantityBlurCount}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3].map(value => (
                          <SelectItem key={value} value={value}>
                            数量 {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                ></ZFormField>
              </ZForm>
              {this.submittedName && (
                <p class="text-success" role="status">
                  已提交：{this.submittedName}（数量 {this.formData.quantity}）
                </p>
              )}
            </CardContent>
          </Card>

          <div data-testid="reka-ref-probe">
            <Primitive
              as="span"
              data-testid="reka-primitive-ref-target"
              ref={(element: unknown) => {
                this.rekaPrimitiveRefReady = !!element;
              }}
            >
              Primitive ref probe
            </Primitive>
            <Primitive
              asChild
              ref={this.rekaPrimitiveAsChildRef.ref}
              data-testid="reka-primitive-as-child-target"
            >
              <span>Primitive asChild ref probe</span>
            </Primitive>
            <span ref={this.rekaPrimitiveObjectRef.ref} data-testid="reka-primitive-object-target">
              Primitive object ref probe
            </span>
            <span data-testid="reka-primitive-ref-state">
              {this.rekaPrimitiveRefReady && this.rekaPrimitiveObjectRef.ref.value
                ? 'ready'
                : 'pending'}
            </span>
            <span data-testid="reka-primitive-as-child-ref-state">
              {this.rekaPrimitiveAsChildRef.ref.value ? 'ready' : 'pending'}
            </span>
            <span data-testid="reka-popover-content-ref-state">
              {this.rekaPopoverContentObjectRef.ref.value ? 'ready' : 'pending'}
            </span>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Dialog / Popover</CardTitle>
            </CardHeader>
            <CardContent>
              <Popover
                open={this.popoverOpen}
                onUpdate:open={value => {
                  this.popoverOpen = value;
                }}
              >
                <PopoverTrigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
                  打开 Popover
                </PopoverTrigger>
                <PopoverContent
                  ref={this.rekaPopoverContentObjectRef.ref}
                  data-testid="reka-popover-content-ref-target"
                  onOpenAutoFocus={(event: Event) => {
                    if (!(event.target instanceof HTMLElement)) return;
                    const content = event.target.querySelector<HTMLElement>(
                      '[data-slot="popover-content"]',
                    );
                    if (!content) return;
                    // The floating positioning wrapper is not the focusable dialog panel.
                    event.preventDefault();
                    content.focus({ preventScroll: true });
                  }}
                >
                  Popover 内容可通过同一主题 token 渲染。
                </PopoverContent>
              </Popover>
            </CardContent>
          </Card>

          <Dialog
            open={this.dialogOpen}
            onUpdate:open={value => {
              this.dialogOpen = value;
            }}
          >
            <DialogTrigger
              class={buttonVariants({ variant: 'outline' })}
              data-testid="shadcn-poc-dialog-open"
            >
              打开 Dialog
            </DialogTrigger>
            <DialogContent onOpenAutoFocus={this._focusDialogTitle}>
              <DialogHeader>
                <DialogTitle as-child>
                  <h2 tabindex={-1} class="outline-none">
                    shadcn-vue POC Dialog
                  </h2>
                </DialogTitle>
                <DialogDescription>
                  这是由官方 shadcn-vue Dialog 组件组合而成的 caller-owned Dialog。
                </DialogDescription>
              </DialogHeader>
              <div class="shadcn-dialog-body">
                <p class="text-muted-foreground">
                  Escape、关闭按钮和遮罩点击会关闭这个 caller-owned Dialog。
                </p>
                <Button variant="secondary" onClick={() => (this.dialogOpen = false)}>
                  关闭
                </Button>
              </div>
              <DialogFooter />
            </DialogContent>
          </Dialog>
          <Dialog
            open={this.secondDialogOpen}
            onUpdate:open={value => {
              this.secondDialogOpen = value;
            }}
          >
            <DialogTrigger
              class={buttonVariants({ variant: 'outline' })}
              data-testid="shadcn-poc-second-dialog-open"
            >
              打开第二个 Dialog
            </DialogTrigger>
            <DialogContent onOpenAutoFocus={this._focusDialogTitle}>
              <DialogHeader>
                <DialogTitle as-child>
                  <h2 tabindex={-1} class="outline-none">
                    Second shared Dialog
                  </h2>
                </DialogTitle>
                <DialogDescription>第二个官方 Dialog 实例。</DialogDescription>
              </DialogHeader>
              <div class="shadcn-dialog-body">
                <p class="text-muted-foreground">两个实例都使用官方 shadcn-vue Dialog 组合。</p>
              </div>
              <DialogFooter />
            </DialogContent>
          </Dialog>
        </div>
      </ZPage>
    );
  }
}
