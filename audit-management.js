'use strict';

const adminSpecs = [
  ['终端组管理',['终端唯一编号','设备名称','虚构 IP','系统版本','所属组']],
  ['用户与部门',['企业用户名','部门','终端编号','授权业务账号']],
  ['管理角色',['管理角色','操作范围','授权责任人']],
  ['策略和规则组',['策略编号','规则组','启用状态','分类范围']],
  ['策略下发记录',['版本','目标用户/部门/终端组','规则和指纹库','同步结果']],
  ['敏感数据版本',['规则库类型','库版本','虚构条目','适用范围']],
  ['风险事件处置',['事件编号','处置状态','级别','处置备注']],
  ['统计与趋势',['起始时间','通道','风险等级']],
  ['筛选导出',['通道','角色与字段范围','脱敏规则']],
  ['管理员行为',['操作类型','操作等级','授权业务记录']],
  ['配置备份恢复',['备份批次','恢复范围','恢复授权']],
  ['授权数据发现',['授权目录','排除目录','任务时间','规则编号']],
  ['第三方集成',['AD/LDAP 或 Syslog','授权接口','协议及字段范围']],
  ['事件字段',['外部事件编号','时间及偏移量','事件类型','记录状态']],
  ['终端及用户字段',['终端标识','模拟 IP','系统版本','企业用户','部门','业务账号']],
  ['应用字段',['应用名称','应用版本','进程标识','运行形态']],
  ['文件字段',['文件名','真实格式','大小字节','源路径','演示指纹','修改时间','父容器及子文件路径']],
  ['行为字段',['动作','通道','方向','源位置','目标位置或收件对象']],
  ['风险及处置字段',['策略及命中规则','敏感分类','风险等级','处置动作','实际结果']],
  ['脱敏证据',['模拟指纹','脱敏摘要','证据授权编号']],
  ['补传字段',['事件编号','发生时间','首次上传/补传时间','同步状态']],
  ['保留与清理',['保留天数','适用事件状态','证据授权及脱敏范围']]
];
function auditManagementPage() {
  const items = req.filter(item=>item.id.startsWith('8.'));
  const selected = items.find(item=>item.id===location.hash.split('/')[1]) || items[0];
  const n = Number(selected.id.split('.')[1]);
  const [title,labels] = adminSpecs[n-1];
  const records = api.list('adminRecords').filter(row=>row.requirement===selected.id);
  const config = records[0];
  const results = api.list('adminRuns').filter(row=>row.requirement===selected.id);
  const picker = DlpUI.control({key:'auditRequirement',label:'审计管理指标',value:selected.id,
    options:items.map(item=>[item.id,item.id+' '+item.title])});
  picker.onchange=()=>{location.hash='audit/'+picker.value;};
  function configure() {
    form('配置管理指标 · '+selected.id,[
      ...labels.map((label,i)=>field('value'+i,label,config?.['value'+i] || (n===22&&i===0?'30':'DEMO-'+(i+1)))),
      field('role','当前角色','管理员',['管理员','审计查看员']),
      toggle('authorized','已确认模拟授权',true)
    ],data=>{
      if (data.role!=='管理员') throw Error('审计查看员仅能读取已授权记录');
      if (n===22 && !/^[1-9]\d*$/.test(data.value0)) throw Error('请输入正整数保留期');
      const duplicate = n===14 && records.some(row=>row.value0===data.value0);
      if (duplicate) throw Error('相同事件编号已登记，不重复计数');
      update('adminRecords',{...data,requirement:selected.id});
    });
  }
  function run() {
    if (!config) return details('请先登记指标条件',[['指标',selected.id]]);
    const modes = ({
      1:['按分组查看','按设备编号查看'],
      2:['查看绑定','解除终端关联'],3:['查看日志','编辑策略','导出证据'],
      4:['查询规则组','启用规则组','禁用规则组'],
      5:['已同步','待同步','模拟下发失败'],
      6:['保存库版本','撤回库版本'],7:['查找事件','处理事件'],
      8:['按通道计数','查看当日汇总'],
      9:['生成脱敏 CSV'],10:['核对管理员审计'],
      11:['创建模拟备份','恢复最近备份'],
      12:['扫描演示目录','路径在排除范围','访问非授权目录'],
      13:['生成模拟集成记录','接口异常'],
      14:['查看事件编号','模拟重复补传'],15:['查看已关联主体','主体映射缺失'],
      16:['查看已关联应用','应用来源未知'],17:['查看文件元数据','无文件事件'],
      18:['查看动作信息','目标不可用'],19:['核对处置与实际结果'],
      20:['预览脱敏证据','请求完整证据'],21:['模拟补传','补传失败','模拟重复补传'],
      22:['预览到期清理','模拟清理到期审计样本']
    })[n];
    form('验证管理指标 · '+selected.id,[
      field('role','当前角色','管理员',['管理员','审计查看员']),
      field('mode','管理动作',modes[0],modes)
    ],input=>{
      const adminOnly = /编辑|启用|禁用|解除|处置|处理|撤回|备份|恢复|补传|清理|下发|扫描|导出/.test(input.mode) &&
        input.mode!=='预览到期清理';
      let outcome = '已记录';
      let reason = '核对 '+title+' · '+config.value0;
      let nOverride = n;
      if (!config.authorized || input.role!=='管理员' && adminOnly) {
        outcome='拒绝';reason='当前角色或数据范围未授权';nOverride=0;
      }
      const mutations = {
        '解除终端关联':()=>api.save('adminRecords',{id:config.id,value2:'未关联'}),
        '启用规则组':()=>api.save('adminRecords',{id:config.id,value2:'已启用'}),
        '禁用规则组':()=>api.save('adminRecords',{id:config.id,value2:'已禁用'}),
        '撤回库版本':()=>api.save('adminRecords',{id:config.id,versionStatus:'已撤回'}),
        '保存库版本':()=>api.save('adminRecords',{id:config.id,versionStatus:'有效'})
      };
      if (nOverride) {
        mutations[input.mode]?.();
        if (input.mode==='创建模拟备份') {
          api.backupConfiguration();
          reason='已备份当前模拟规则、策略及管控配置';
        }
        if (input.mode==='恢复最近备份') {
          reason=api.restoreConfiguration()?'已恢复上次模拟配置':'暂无备份快照';
          if (reason==='暂无备份快照') outcome='未执行';
        }
        if (input.mode==='按通道计数'||input.mode==='查看当日汇总') {
          const counts = api.list('events').reduce((acc,event)=>{
            if (input.mode==='按通道计数'||event.time?.slice(0,10)===new Date().toISOString().slice(0,10)) {
              acc[event.channel]=(acc[event.channel]||0)+1;
            }
            return acc;
          },{});
          reason=Object.entries(counts).map(([channel,count])=>channel+' '+count).join('；') || '暂无统计事件';
        }
        if (input.mode==='查找事件'||input.mode==='处理事件') {
          const found=api.list('events').find(event=>event.id===config.value0);
          if (!found) {outcome='未找到';reason='登记的事件编号不存在';}
          else if (input.mode==='处理事件') api.save('events',{id:found.id,note:config.value3,handling:config.value1});
        }
        if (input.mode==='生成脱敏 CSV') {
          const events=api.list('events').filter(event=>event.channel===config.value0);
          const rows=[['时间','通道','动作','结果'],...events.map(event=>[event.time,event.channel,event.operation,event.outcome])];
          const csv=rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\n');
          const url = URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
          Object.assign(el('a'),{href:url,download:'脱敏演示审计.csv'}).click();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
          reason='已导出 '+events.length+' 条，未包含主体、内容和地址';
        }
        const special = {
          '模拟下发失败':['失败','模拟终端未确认下发版本'],
          '待同步':['待同步','终端离线，等待新版本同步'],
          '路径在排除范围':['未采集','目录已排除'],
          '访问非授权目录':['拒绝','不在授权业务目录'],
          '接口异常':['失败','模拟授权接口未响应'],
          '模拟重复补传':['已去重','依据已有事件编号，不重复计数'],
          '主体映射缺失':['已记录','企业主体：未知'],
          '应用来源未知':['已记录','应用来源：未知'],
          '无文件事件':['不适用','无文件元数据'],
          '目标不可用':['已记录','目标字段：未知'],
          '请求完整证据':['拒绝','完整文件及截图证据未授权'],
          '补传失败':['失败','模拟发送失败，保留事件重试记录']
        };
        if (special[input.mode]) [outcome,reason] = special[input.mode];
        if ([20,22].includes(n) && input.mode!=='请求完整证据') {
          reason=n===20?'已展示授权的脱敏摘要':'按 '+config.value0+' 天预览虚构过期样本，正式保留期需审批';
        }
      }
      const event = api.event('管理审计',title,input.mode,outcome,reason,'—',input.role);
      api.save('adminRuns',{requirement:selected.id,eventId:event.id,role:input.role,mode:input.mode,outcome,reason});
      render();
      return event;
    },'执行管理核验');
  }
  return panel('管理权限与审计字段核验',
    group(picker,button('配置管理指标',configure,true),button('模拟管理核验',run)),
    table(['登记字段','当前值'],labels.map((label,i)=>[label,config?.['value'+i] || '待登记'])),
    list(['角色','动作','结果','依据'],results,r=>[r.role,r.mode,r.outcome,r.reason]));
}
