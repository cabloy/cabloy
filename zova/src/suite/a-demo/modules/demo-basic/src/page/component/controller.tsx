import type { ControllerForm } from 'zova-module-a-form';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from 'components/ui/dialog';
import { z } from 'zod';
import { BeanControllerPageBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZForm, ZFormField } from 'zova-module-a-form';
import { ZButton } from 'zova-module-basic-button';
import { ZPage } from 'zova-module-home-base';

import Badge from '../../component/shadcn/Badge.vue';
import Button from '../../component/shadcn/Button.vue';
import Card from '../../component/shadcn/Card.vue';
import Input from '../../component/shadcn/Input.vue';
import Popover from '../../component/shadcn/Popover.vue';
import Select from '../../component/shadcn/Select.vue';

interface PocFormData {
  name: string;
  quantity: number;
}

@Controller()
export class ControllerPageComponent extends BeanControllerPageBase {
  resetTime: Date = new Date();
  dialogOpen = false;
  secondDialogOpen = false;
  popoverOpen = false;
  submittedName = '';
  formData: PocFormData = { name: '', quantity: 1 };
  formController?: ControllerForm<PocFormData>;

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
          <Card
            v-slots={{
              header: () => <div class="shadcn-poc-card-heading">shadcn-vue 共存 POC</div>,
              footer: () => (
                <div class="shadcn-poc-row shadcn-poc-row-end">
                  <ZButton
                    class="shadcn-poc-button shadcn-poc-button-outline"
                    onPerform={() => {
                      this.resetTime = new Date();
                    }}
                  >
                    使用 ZButton 重置
                  </ZButton>
                  <span class="shadcn-poc-muted">{this.resetTime.toLocaleTimeString()}</span>
                </div>
              ),
            }}
          >
            <p class="shadcn-poc-muted">
              组件只负责视觉与原生交互；Zova Controller、ZForm、ZFormField 和 ZButton
              继续拥有行为状态。
            </p>
            <div class="shadcn-poc-row">
              <Badge>Card / Badge</Badge>
              <span class="shadcn-poc-muted">主题由 Cabloy Theme Bean 和 data-theme 驱动</span>
            </div>
          </Card>

          <Card
            v-slots={{
              header: () => <div class="shadcn-poc-card-heading">Foundation variants</div>,
            }}
          >
            <div class="shadcn-poc-row" data-testid="shadcn-poc-foundation">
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
            </div>
          </Card>

          <Card v-slots={{ header: () => <div class="shadcn-poc-card-heading">Theme matrix</div> }}>
            <div class="shadcn-poc-row" data-testid="shadcn-poc-theme-matrix">
              <label class="shadcn-poc-theme-control">
                <span>Dark mode</span>
                <select
                  aria-label="POC dark mode"
                  class="shadcn-poc-select shadcn-poc-theme-select"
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
                  class="shadcn-poc-select shadcn-poc-theme-select"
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
            <p class="shadcn-poc-muted" data-testid="shadcn-poc-theme-state">
              {`theme=${String(this.$theme.name)}; dark=${String(this.$theme.dark)}`}
            </p>
          </Card>

          <Card
            v-slots={{ header: () => <div class="shadcn-poc-card-heading">ZFormField 绑定</div> }}
          >
            <ZForm<PocFormData>
              controllerRef={ref => {
                this.formController = ref;
              }}
              data={this.formData}
              zodSchema={z.object({
                name: z.string().min(3, '至少输入 3 个字符'),
                quantity: z.number().int().min(1).max(10),
              })}
              onSubmitData={({ value }) => {
                this.submittedName = value.name;
                this.formData = value;
              }}
              slotFooter={form => (
                <div class="shadcn-poc-row shadcn-poc-row-end">
                  <ZButton
                    type="submit"
                    class="shadcn-poc-button shadcn-poc-button-default"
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
                    {...props}
                    class="shadcn-poc-input"
                    modelValue={field.field.state.value as string}
                    onUpdate:modelValue={value => {
                      field.setValue(value);
                    }}
                    onBlur={() => field.handleBlur()}
                    placeholder="输入至少 3 个字符"
                    data-testid="shadcn-poc-input"
                  ></Input>
                )}
              ></ZFormField>
              <ZFormField
                name="quantity"
                slotDefault={({ props }, field) => (
                  <Select
                    {...props}
                    class="shadcn-poc-select"
                    modelValue={field.field.state.value as number}
                    items={[
                      { label: '数量 1', value: 1 },
                      { label: '数量 2', value: 2 },
                      { label: '数量 3', value: 3 },
                    ]}
                    onUpdate:modelValue={value => field.setValue(value)}
                    onBlur={() => field.handleBlur()}
                    data-testid="shadcn-poc-select"
                  ></Select>
                )}
              ></ZFormField>
            </ZForm>
            {this.submittedName && (
              <p class="shadcn-poc-success" role="status">
                已提交：{this.submittedName}
              </p>
            )}
          </Card>

          <Card
            v-slots={{ header: () => <div class="shadcn-poc-card-heading">Dialog / Popover</div> }}
          >
            <div class="shadcn-poc-row">
              <Popover
                open={this.popoverOpen}
                onUpdate:open={value => {
                  this.popoverOpen = value;
                }}
                v-slots={{
                  trigger: () => '打开 Popover',
                  default: () => <span>Popover 内容可通过同一主题 token 渲染。</span>,
                }}
              ></Popover>
            </div>
          </Card>

          <Dialog
            open={this.dialogOpen}
            onUpdate:open={value => {
              this.dialogOpen = value;
            }}
          >
            <DialogTrigger
              class="shadcn-poc-button shadcn-poc-button-outline"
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
                <p class="shadcn-poc-muted">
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
              class="shadcn-poc-button shadcn-poc-button-outline"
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
                <p class="shadcn-poc-muted">两个实例都使用官方 shadcn-vue Dialog 组合。</p>
              </div>
              <DialogFooter />
            </DialogContent>
          </Dialog>
        </div>
      </ZPage>
    );
  }
}
