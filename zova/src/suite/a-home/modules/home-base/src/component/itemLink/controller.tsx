import { RouterLink } from '@cabloy/vue-router';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { IIconRecord, ZIcon } from 'zova-module-a-icon';

export interface ControllerItemLinkProps {
  title: string;
  description?: string;
  icon?: keyof IIconRecord;
  href?: string;
  to?: string | object;
  target?: string;
}

@Controller()
export class ControllerItemLink extends BeanControllerBase {
  static $propsDefault = {
    description: '',
    icon: '',
    target: '_blank',
  };

  _renderLink() {
    const domContent = [
      <ZIcon name={this.$props.icon} width={24}></ZIcon>,
      <div>
        <div>{this.$props.title}</div>
        {this.$props.description && <div class="text-gray-400">{this.$props.description}</div>}
      </div>,
    ];
    if (this.$props.href) {
      return (
        <a href={this.$props.href} target={this.$props.target} title={this.$props.title}>
          {domContent}
        </a>
      );
    }
    if (!this.$props.to) {
      return <a href="#" title={this.$props.title}>{domContent}</a>;
    }
    return <RouterLink to={this.$props.to} title={this.$props.title}>{domContent}</RouterLink>;
  }

  protected render() {
    return this._renderLink();
  }
}
