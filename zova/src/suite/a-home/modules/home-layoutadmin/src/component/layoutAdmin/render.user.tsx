import { RouterLink } from '@cabloy/vue-router';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';
import { resolveImagePreviewUrl } from 'zova-module-basic-image';

import { Avatar, AvatarFallback, AvatarImage } from 'components/ui/avatar';
import { Button } from 'components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from 'components/ui/dropdown-menu';

@Render()
export class RenderUser extends BeanRenderBase {
  public render() {
    const avatar = resolveImagePreviewUrl(this.$passport.user?.avatar, this.sys.config.api.baseURL) || this.$scopeBase.config.avatar.empty;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger as-child><Button variant="ghost" size="icon" class="size-9" aria-label={this.scope.locale['Account Settings']()} title={this.scope.locale['Account Settings']()}><Avatar><ClientOnly v-slots={{ placeholder: () => <AvatarFallback>?</AvatarFallback>, default: () => <AvatarImage src={avatar} alt="avatar" /> }} /></Avatar></Button></DropdownMenuTrigger>
        <DropdownMenuContent class="w-56">
          <DropdownMenuLabel>{this.$passport.displayName}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem as-child><RouterLink to={this.$router.getPagePath('/home/user/account')}>{this.scope.locale['Account Settings']()}</RouterLink></DropdownMenuItem>
          <DropdownMenuItem as-child><ZButton class="w-full justify-start border-0 bg-transparent p-0 font-normal" onPerform={async () => { await this.$passport.logout().mutateAsync(); }}>{this.scope.locale.Logout()}</ZButton></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
}
