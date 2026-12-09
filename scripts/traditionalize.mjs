/* YJYQ V2: limited, dependency-free Simplified to Traditional Chinese display conversion.
 * Operates on presentation text, never lottery numbers or identifiers. */
const phrases=[["搜索","搜尋"],["查找","搜尋"],["开奖记录","開獎紀錄"],["开奖结果","開獎結果"],["开奖时间","開獎時間"],["开奖后","開獎後"],["搅珠机","攪珠機"],["特别号","特別號"],["正选号码","正選號碼"],["历史回测","歷史回測"],["资料导航","資料導覽"],["数据中心","數據中心"],["官方演示","官方示範"],["恢复","恢復"],["后台","後台"]];
const pairs="来:來 赛:賽 会:會 员:員 记:記 湾:灣 门:門 风:風 赢:贏 输:輸 易:易 只:只 体:體 够:夠 协:協 应:應 强:強 适:適 须:須 环:環 头:頭 丢:丟 职:職 货:貨 观:觀 感:感 势:勢 总:總 原:原 产:產 帐:帳 活:活 调:調 誉:譽 鉴:鑑 随:隨 筛:篩 筹:籌 教:教 育:育 处:處 幅:幅 贷:貸 续:續 财:財 路:路 问:問 专:專 盘:盤 责:責 归:歸 册:冊 刷:刷 试:試 户:戶 险:險 烦:煩 厌:厭 养:養 东:東 切:切 写:寫 扑:撲 击:擊 关:關 节:節 领:領 复:複 户:戶 星:星 难:難 想:想 姓:姓 绘:繪 抢:搶 填:填 庆:慶 戏:戲 偿:償 择:擇 计:計 维:維 向:向 涨:漲 跌:跌 话:話 觉:覺 缘:緣 留:留 觉:覺 纯:純 靠:靠 启:啟 简:簡 数:數 据:據 资:資 号:號 码:碼 开:開 奖:獎 结:結 历:歷 录:錄 统:統 计:計 选:選 机:機 搅:攪 别:別 预:預 测:測 过:過 对:對 当:當 时:時 间:間 进:進 实:實 际:際 现:現 场:場 发:發 后:後 变:變 复:複 查:查 认:認 证:證 验:驗 标:標 题:題 说:說 点:點 击:擊 页:頁 显:顯 询:詢 区:區 视:視 频:頻 图:圖 单:單 独:獨 览:覽 与:與 为:為 从:從 种:種 类:類 关:關 键:鍵 词:詞 线:線 运:運 营:營 网:網 设:設 务:務 总:總 论:論 较:較 轮:輪 换:換 读:讀 审:審 负:負 责:責 触:觸 达:達 义:義 户:戶 权:權 限:限 连:連 优:優 势:勢 风:風 险:險 参:參 辑:輯 侧:側 试:試 条:條 误:誤 请:請 详:詳 细:細 讯:訊 强:強 调:調 还:還 该:該 这:這 个:個 们:們 处:處 领:領 帮:幫 让:讓 并:並 专:專 业:業 够:夠 动:動 态:態 决:決 径:徑 导:導 旧:舊 术:術 语:語 见:見 编:編 补:補 转:轉 规:規 没:沒 龙:龍 马:馬 鸡:雞 猪:豬 错:錯 竞:競 争:爭 须:須 样:樣 组:組 级:級 顶:頂 边:邊 异:異 续:續 却:卻 无:無 况:況 压:壓 缩:縮 热:熱 门:門 红:紅 绿:綠 蓝:藍 颜:顏 摇:搖 国:國 农:農 师:師 传:傳 获:獲 构:構 维:維 护:護 储:儲 准:準 确:確 趋:趨 额:額 费:費 监:監 锁:鎖 状:狀 观:觀 亲:親 怀:懷 划:劃 报:報 载:載 汇:匯 启:啟 暂:暫 声:聲 静:靜 闭:閉 丰:豐 释:釋 终:終 签:簽 万:萬 亿:億 项:項 盖:蓋 众:眾 经:經 库:庫 记:記 始:始 往:往 轻:輕 滤:濾 乡:鄉 长:長 队:隊 误:誤 会:會 则:則 仅:僅 账:賬 产:產 币:幣 产:產 领:領 讲:講 设:設 存:存 组:組 软:軟 体:體 频:頻 谨:謹 稳:穩 关:關 鼠:鼠 虎:虎 牛:牛 羊:羊 兔:兔 版:版 办:辦 费:費 庆:慶 称:稱 移:移 双:雙 模:模 拟:擬 内:內 设:設 介:介 着:著 级:級 简:簡 智:智 领:領 报:報";
const characters=new Map(pairs.split(/\s+/).filter(Boolean).map(v=>v.split(':')));
export function toTraditional(text){
 if(typeof text!=='string'||!text)return text;
 let result=text;
 for(const [a,b] of phrases)result=result.split(a).join(b);
 return [...result].map(c=>characters.get(c)||c).join('');
}

/* Reverse the same presentation dictionary for the optional Simplified view.
   Explicit phrase overrides handle ambiguous character variants in site UI. */
const simplifiedPhrases=[
 ['開獎紀錄','开奖记录'],['開獎結果','开奖结果'],['最新開獎結果','最新开奖结果'],
 ['歷史紀錄','历史记录'],['數據中心','数据中心'],['號碼資料','号码资料'],
 ['攪珠機','搅珠机'],['特別號','特别号'],['正選號碼','正选号码'],
 ['生肖號碼','生肖号码'],['搜尋','搜索'],['香港賽馬會','香港赛马会'],
 ['官方示範','官方演示'],['資料來源','资料来源'],['資料導覽','资料导航'],
 ['統計方法','统计方法'],['出現次數','出现次数'],['最近紀錄','最近记录'],
 ['機率','概率'],['後台','后台']
];
const reverseCharacters=new Map([...characters].map(([a,b])=>[b,a]));
// Context-specific characters whose conversion would otherwise be ambiguous.
reverseCharacters.set('裡','里');
reverseCharacters.set('臺','台');
reverseCharacters.set('著','着');
export function toSimplified(text){
 if(typeof text!=='string'||!text)return text;
 let result=text;
 for(const [a,b] of simplifiedPhrases)result=result.split(a).join(b);
 return [...result].map(c=>reverseCharacters.get(c)||c).join('');
}
