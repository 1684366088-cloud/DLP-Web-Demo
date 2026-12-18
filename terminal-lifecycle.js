'use strict';

function terminalLifecyclePage() {
  const id=location.hash.split('/')[1];
  if (!['1.06','1.07','1.08','1.09','1.10'].includes(id)) return el('span');
  const terminals=api.list('terminals');
  const option=terminalIds();
  function simulate() {
    if (id==='1.08') return form('离线快照核验',[
      field('terminal','受管演示终端',option[0],option),
      field('action','离线操作','断开连接',['断开连接','恢复连接','模拟本地外发'])
    ],input=>{
      requireDemoAdmin();
      const terminal=api.list('terminals').find(t=>t.id===input.terminal);
      if (input.action==='模拟本地外发') {
        if (terminal.status!=='离线') throw Error('请先断开此终端');
        return operate(()=>api.simulatePolicy(terminal.id,'USB','违规样本'));
      }
      return operate(()=>api.changeTerminal(terminal.id,input.action==='断开连接'?'离线':'在线'));
    },'执行终端状态校验');
    const fields=[field('terminal','受管演示终端',option[0],option)];
    if (id==='1.06') fields.push(field('action','生命周期动作','安装',['安装','配置','手动更新','授权卸载']),
      field('version','目标客户端版本','DEMO-V2'),field('configuration','授权站点配置','DEMO-CONFIG'),
      field('operator','操作权限','授权维护员',['授权维护员','普通用户']));
    if (id==='1.07') fields.push(count('timeout','在线超时阈值（分钟）',5),
      count('elapsed','末次通信距现在（分钟）',0),toggle('error','模拟通信故障'));
    if (id==='1.09') fields.push(field('presented','出示的模拟证书','DEMO-CERT-1'),
      field('action','模拟通信动作','核对连接',['核对连接','更新信任证书']),
      field('newCertificate','待更新模拟证书','DEMO-CERT-2'),
      toggle('secure','模拟加密通道已建立',true),toggle('authorized','证书配置已授权',true));
    if (id==='1.10') fields.push(field('role','维护身份','普通用户',['普通用户','授权维护员']),
      field('action','维护操作','终止代理',['终止代理','取消启动','卸载']),
      toggle('managed','企业授权受管终端',true),toggle('normal','操作系统正常启动模式',true));
    form('终端生命周期与保护校验',fields,input=>{
      requireDemoAdmin();
      const terminal=api.list('terminals').find(t=>t.id===input.terminal);
      const changes={};
      let status='已记录';
      let reason='';
      if (id==='1.06') {
        const installed=terminal.installed ?? true;
        if (input.operator!=='授权维护员') {status='拒绝';reason='维护角色未获授权';}
        else if (input.action!=='安装'&&!installed) {status='不可执行';reason='终端尚未安装客户端';}
        else if (input.action==='安装') {
          Object.assign(changes,{installed:true,status:'在线',version:input.version,lastSeen:new Date().toISOString()});
          reason='模拟安装完成';
        } else if (input.action==='配置') {
          changes.localConfiguration=input.configuration;
          reason='站点配置已登记';
        } else if (input.action==='手动更新') {
          changes.version=input.version;
          reason='模拟客户端版本已更新';
        } else {
          Object.assign(changes,{installed:false,status:'离线',version:'已卸载',cachedPolicies:[]});
          reason='已完成授权模拟卸载';
        }
      } else if (id==='1.07') {
        if (!input.timeout) throw Error('超时阈值须大于零');
        status=input.error?'异常':input.elapsed>=input.timeout?'离线':'在线';
        Object.assign(changes,{status,timeoutMinutes:input.timeout,lastSeen:new Date(Date.now()-input.elapsed*60_000).toISOString()});
        reason='距末次通信 '+input.elapsed+' 分钟；阈值 '+input.timeout+' 分钟';
      } else if (id==='1.09') {
        const expected=terminal.trustedCertificate || 'DEMO-CERT-1';
        if (!input.secure||!input.authorized||input.presented!==expected) {
          status='拒绝';reason='加密模拟通道、授权或管理端身份校验未通过';
        } else if (input.action==='更新信任证书') {
          changes.trustedCertificate=input.newCertificate;reason='演示信任配置已更新';
        } else reason='模拟加密通道已建立且管理端身份匹配';
      } else {
        if (!input.managed||!input.normal) {status='不适用';reason='仅在授权受管且正常启动模式适用';}
        else if (input.role!=='授权维护员') {status='拒绝';reason='普通用户不具备维护操作权限';}
        else {status='授权维护';reason='演示管理员维护操作已获许可：'+input.action;}
      }
      if (Object.keys(changes).length) api.save('terminals',{id:terminal.id,...changes});
      return operate(()=>api.event('终端',terminal.id,input.action || '通信状态检查',status,reason,terminal.id));
    },'执行终端状态校验');
  }
  return panel('终端生命周期与保护',button('进入专属终端校验',simulate),
    table(['设备','客户端版本','状态','通信阈值','末次通信','模拟信任配置','已缓存规则快照'],terminals.map(t=>[
      t.id,t.version,t.status,t.timeoutMinutes || '未配置',t.lastSeen || '未知',
      t.trustedCertificate || 'DEMO-CERT-1',
      (t.cachedPolicies || []).map(policy=>policy.ruleSnapshot?.name+(policy.ruleSnapshot?.type==='指纹'?' / '+policy.ruleSnapshot.pattern:'')).join('、') || '无'
    ])));
}
