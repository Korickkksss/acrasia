// Dashboard look and client-side behaviour (styles + one small script). No dependencies.

const CSS = `:root{--bg:#0b0c10;--line:rgba(255,255,255,.08);--mut:#9094a0;--tx:#eceef2;--ease:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}html{scroll-behavior:smooth}
body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--tx);min-height:100vh;overflow-x:hidden}
body.lock{overflow:hidden}
body:before,body:after{content:"";position:fixed;z-index:-1;border-radius:50%;filter:blur(100px);pointer-events:none;opacity:.8}
body:before{width:460px;height:460px;background:rgba(var(--rgb),.4);top:-160px;right:-140px;animation:drift 14s ease-in-out infinite alternate}
body:after{width:380px;height:380px;background:rgba(var(--rgb),.18);bottom:-140px;left:-140px;animation:drift 18s ease-in-out infinite alternate-reverse}
.wrap{max-width:780px;margin:auto;padding:0 16px 120px;animation:fade .5s both}
a{color:var(--c);text-decoration:none}h1,h2,h3,h4{margin:0}
.rise{animation:rise .55s var(--ease) backwards;animation-delay:calc(var(--i,0)*40ms)}
.i{flex:none;vertical-align:-.2em}
small{color:#7f838e;display:block;margin-top:4px}
.eyebrow{color:var(--c);font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin:0}
.empty{text-align:center;color:var(--mut);padding:30px 0}.empty[hidden]{display:none}

/* top bar */
.top{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:10px;margin:0 -16px 10px;padding:10px 16px;background:rgba(11,12,16,.74);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-bottom:1px solid var(--line)}
.top .tt{flex:1;min-width:0;display:flex;align-items:center;gap:10px;color:#fff;font-weight:650}.top .tt span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.top button,.ghost{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.05);border:1px solid var(--line);color:#e6e8ee;border-radius:11px;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer;transition:background .2s,transform .15s,border-color .2s}
.top button:hover,.ghost:hover{background:rgba(255,255,255,.09);border-color:rgba(var(--rgb),.5)}
.top button:active,.ghost:active{transform:scale(.94)}
.top kbd{font:11px system-ui;color:#8d919c;border:1px solid var(--line);border-radius:6px;padding:1px 6px}
.ph{display:flex;align-items:center;justify-content:center;font-weight:700;color:#cfd2d9;letter-spacing:.02em;background:#1c1f26;object-fit:cover}
.ph.sm{width:30px;height:30px;border-radius:9px;font-size:12px;flex:none}

/* sidebar */
.bd{position:fixed;inset:0;z-index:19;background:rgba(0,0,0,.55);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .3s}.bd.open{opacity:1;pointer-events:auto}
.drawer{position:fixed;inset:0 auto 0 0;width:84%;max-width:312px;z-index:20;overflow-y:auto;padding:14px 12px 30px;background:rgba(14,15,19,.97);border-right:1px solid var(--line);transform:translateX(-104%);transition:transform .38s var(--ease);scrollbar-width:thin}
.drawer.open{transform:none}
.dh{display:flex;justify-content:space-between;align-items:center;margin:2px 6px 12px;gap:8px}
.dh b{display:flex;align-items:center;gap:10px;min-width:0}.dh b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dh button{background:0;border:0;color:#aaa;cursor:pointer;padding:4px}
.nv{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:11px;color:#c3c6cf;font-size:14px;transition:background .2s,transform .2s,color .2s}
.nv:hover{background:rgba(255,255,255,.06);transform:translateX(3px)}
.nv.cur{background:rgba(var(--rgb),.16);color:#fff;box-shadow:inset 3px 0 0 var(--c)}
.nv .dot{margin-left:auto}.nv .bolt{margin-left:auto;opacity:.45}
.drawer h4{display:flex;align-items:center;gap:8px;margin:18px 12px 5px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:rgb(var(--gc,141,145,156))}
.dot{width:7px;height:7px;border-radius:50%;background:var(--c);animation:pulse 2s infinite}

/* tiles + hero */
.tile{flex:none;display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:13px;background:rgba(var(--gc,var(--rgb)),.16);color:rgb(var(--gc,var(--rgb)));box-shadow:inset 0 0 0 1px rgba(var(--gc,var(--rgb)),.25)}
.hero{display:flex;gap:14px;align-items:center;margin:10px 0 16px}
.hero h2{font-size:24px;letter-spacing:-.02em}
.hero .em{display:inline-flex;color:var(--c)}
.hero .ph,.hero img{width:60px;height:60px;border-radius:18px;box-shadow:0 8px 28px -8px rgba(var(--rgb),.7)}
.banner{position:relative;overflow:hidden;padding:22px 18px;border-radius:24px;border:1px solid var(--line);background:linear-gradient(135deg,rgba(var(--rgb),.28),rgba(255,255,255,.02) 70%);background-size:cover;background-position:center}
.banner.img:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,12,16,.92),rgba(11,12,16,.55))}
.banner>*{position:relative}
.banner:after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.07) 50%,transparent 70%);transform:translateX(-100%);animation:sheen 5s ease-in-out 1s infinite;pointer-events:none}
.banner .cta{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}

/* cards + stats */
.card,.stat,.sys{background:linear-gradient(160deg,rgba(255,255,255,.05),rgba(255,255,255,.014));border:1px solid var(--line);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.card{position:relative;overflow:hidden;border-radius:18px;padding:16px;margin:12px 0}
.card h3{font-size:12px;text-transform:uppercase;letter-spacing:.09em;color:var(--mut);margin-bottom:8px;display:flex;align-items:center;gap:8px}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}
.stat{border-radius:16px;padding:14px;color:var(--mut);font-size:12px;transition:transform .3s var(--ease),border-color .3s}
.stat b{display:block;font-size:26px;color:#fff;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.meter{display:block;height:5px;border-radius:5px;background:rgba(255,255,255,.08);margin-top:8px;overflow:hidden}.meter b{display:block;height:100%;font-size:0;border-radius:5px;background:linear-gradient(90deg,rgba(var(--rgb),.5),var(--c));animation:widen 1.1s var(--ease) .3s backwards}
.live{display:inline-block;width:8px;height:8px;border-radius:50%;background:#3ddc84;animation:pulseg 1.8s infinite}
.mini{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}.mini div{font-size:12px;color:var(--mut)}.mini b{display:block;font-size:17px;color:#fff}
.chart{display:flex;align-items:flex-end;gap:3px;height:84px;margin-top:12px}
.chart i{flex:1;border-radius:4px 4px 0 0;background:linear-gradient(to top,rgba(var(--rgb),.25),var(--c));transform-origin:bottom;animation:grow .8s var(--ease) backwards;animation-delay:calc(var(--i)*28ms)}
.axis{display:flex;justify-content:space-between;font-size:10px;color:#666a75;margin-top:6px}
.bars{margin-top:6px}.br{display:grid;grid-template-columns:minmax(70px,110px) 1fr 38px;gap:10px;align-items:center;font-size:13px;margin-top:10px;color:#cfd2d9}
.br span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.br b{text-align:right;color:#fff;font-variant-numeric:tabular-nums}
.br i{display:block;height:8px;border-radius:8px;background:rgba(255,255,255,.07);position:relative;overflow:hidden}
.br i:after{content:"";position:absolute;inset:0;width:var(--w);border-radius:8px;background:linear-gradient(90deg,rgba(var(--rgb),.45),var(--c));animation:widen 1s var(--ease) .4s backwards}
.sys:before,.card:before{content:"";position:absolute;inset:0;border-radius:inherit;background:radial-gradient(240px circle at var(--mx,50%) var(--my,50%),rgba(var(--rgb),.14),transparent 65%);opacity:0;transition:opacity .3s;pointer-events:none}
@media(hover:hover){.sys:hover:before,.card:hover:before{opacity:1}.stat:hover{transform:translateY(-3px);border-color:rgba(var(--rgb),.5)}}

/* search + chips */
.tools{display:flex;flex-direction:column;gap:10px;margin:18px 0 10px}
.search{position:relative}.search svg{position:absolute;left:13px;top:50%;transform:translateY(-50%);opacity:.6;pointer-events:none}.search input{margin:0;padding-left:38px;border-radius:14px}
.chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px}.chips::-webkit-scrollbar{display:none}
.chips button{flex:none;display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.04);border:1px solid var(--line);color:#a3a7b1;padding:7px 14px;border-radius:999px;font:inherit;font-size:13px;cursor:pointer;transition:all .25s var(--ease)}
.chips button.on{background:var(--c);border-color:var(--c);color:#fff;box-shadow:0 6px 18px -6px rgba(var(--rgb),.8)}
.quick{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.quick a{display:inline-flex;align-items:center;gap:7px;color:#dfe1e7;font-size:13px;padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.04);transition:all .25s var(--ease)}
.quick a:hover{border-color:rgba(var(--rgb),.7);background:rgba(var(--rgb),.14);transform:translateY(-2px)}

/* sections + item cards */
.sec{margin:26px 0 0;--gc:var(--gcol)}.sec[hidden]{display:none}
.sec-h{display:flex;align-items:center;gap:12px;margin:0 2px 12px}
.sec-h h3{font-size:17px;letter-spacing:-.01em}.sec-h small{margin:0;font-size:13px}
.sec-h em{margin-left:auto;font-style:normal;font-size:12px;color:rgb(var(--gc));background:rgba(var(--gc),.12);padding:3px 10px;border-radius:999px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:400px){.grid{grid-template-columns:1fr}}
.sys{position:relative;overflow:hidden;border-radius:18px;padding:15px;color:#fff;display:flex;flex-direction:column;gap:7px;transition:transform .3s var(--ease),border-color .3s,box-shadow .3s}
.sys[hidden]{display:none}.sys b{font-size:15px}.sys small{margin:0;line-height:1.35}
.sys .top2{display:flex;align-items:center;justify-content:space-between}
.sys .st{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:8px;font-size:12px;color:#6c707b}
@media(hover:hover){.sys:hover{transform:translateY(-4px);border-color:rgba(var(--gc,var(--rgb)),.65);box-shadow:0 14px 34px -14px rgba(var(--gc,var(--rgb)),.6)}}
.sys:active{transform:scale(.97)}
.srv{flex-direction:row;align-items:center;gap:14px;margin:10px 0}.srv .ph,.srv img{width:46px;height:46px;border-radius:14px}.srv b{flex:1}
.pill{padding:4px 10px;border-radius:999px;border:1px solid #2d313a;color:#9ea2ad;font-size:12px}
.pill.on{border-color:rgba(var(--rgb),.6);color:var(--c);background:rgba(var(--rgb),.1)}
.pill.run{border-color:rgba(var(--gc),.45);color:rgb(var(--gc));background:rgba(var(--gc),.1)}
.duo{display:grid;gap:0 12px}@media(min-width:760px){.duo{grid-template-columns:1fr 1fr}}

/* forms */
label.f{display:block;font-size:13px;color:#a8acb7;margin-top:12px}
input,select,textarea{width:100%;margin-top:5px;padding:11px 12px;background:rgba(0,0,0,.35);color:#f1f2f5;border:1px solid #2d313a;border-radius:12px;font:inherit;transition:border-color .2s,box-shadow .2s,background .2s}
input:focus,select:focus,textarea:focus{outline:0;border-color:var(--c);box-shadow:0 0 0 3px rgba(var(--rgb),.22);background:rgba(0,0,0,.5)}
input[type=color]{height:46px;padding:3px;cursor:pointer}textarea{resize:vertical}
label.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--line);cursor:pointer}label.row:first-child{border-top:0}label.row small{margin:0}label.row input{display:none}
label.row i{flex:none;width:48px;height:28px;border-radius:14px;background:#343842;position:relative;transition:background .3s}
label.row i:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.4);transition:left .35s cubic-bezier(.34,1.56,.64,1)}
label.row input:checked+i{background:var(--c)}label.row input:checked+i:after{left:23px}
code{background:rgba(0,0,0,.4);border:1px solid #2a2e37;padding:4px 10px;border-radius:9px;display:inline-block;font-size:13px;word-break:break-word}
.bar{position:fixed;left:0;right:0;bottom:0;z-index:9;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(to top,var(--bg) 60%,transparent);display:flex;justify-content:center;animation:barup .55s var(--ease) both}
.bar button,.btn{position:relative;overflow:hidden;background:linear-gradient(135deg,var(--c),rgba(var(--rgb),.7));color:#fff;border:0;border-radius:14px;padding:14px 28px;font:650 16px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:728px;cursor:pointer;box-shadow:0 10px 30px -10px rgba(var(--rgb),.8);transition:transform .2s,filter .2s}
.bar button:hover,.btn:hover{filter:brightness(1.1)}.bar button:active,.btn:active{transform:scale(.97)}
form.dirty .bar button{animation:pulse 1.8s infinite}.bar button:disabled,.btn:disabled{filter:grayscale(.3) brightness(.9)}
.ds{position:absolute;top:-12px;left:50%;transform:translate(-50%,8px);opacity:0;background:#1c1f26;border:1px solid var(--line);padding:4px 12px;border-radius:999px;font-size:12px;color:#d8dae0;transition:all .3s var(--ease);pointer-events:none;white-space:nowrap}
form.dirty .ds{opacity:1;transform:translate(-50%,0)}
.sp{width:16px;height:16px;border-radius:50%;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;animation:spin .7s linear infinite}
.rp{position:absolute;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:rgba(255,255,255,.35);transform:scale(0);animation:ripple .6s linear;pointer-events:none}
.toast{position:sticky;top:64px;z-index:6;white-space:pre-line;cursor:pointer;background:linear-gradient(135deg,#1f7a4a,#176a3f);border:1px solid #2b9c61;padding:11px 15px;border-radius:12px;margin:8px 0;overflow:hidden;animation:toast 3.2s var(--ease) both}
.toast.out{display:none}.toast a{color:#fff;text-decoration:underline;margin-left:10px;white-space:nowrap}
.toast.keep{animation:none}.toast.err{background:linear-gradient(135deg,#8a2a2d,#6e2023);border-color:#c0383c}
.login{text-align:center;padding:90px 0 24px}.logo{display:inline-flex;color:var(--c);animation:float 3.5s ease-in-out infinite}
.login h1{font-size:36px;margin:8px 0;letter-spacing:-.03em}.login h1 span{background:linear-gradient(90deg,var(--c),#fff,var(--c));background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 5s linear infinite}
.login p{color:var(--mut);margin:0 0 26px}.login .btn{display:inline-flex;width:auto;color:#fff}
.feat{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:22px}.feat span{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);color:#a8acb7;background:rgba(255,255,255,.03)}

/* command center */
.runbar{position:sticky;top:58px;z-index:5;display:flex;align-items:center;gap:10px;margin:12px 0;padding:10px 12px;border-radius:16px;background:rgba(20,22,28,.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--line)}
.runbar label{font-size:12px;color:var(--mut);white-space:nowrap;display:flex;align-items:center;gap:6px}.runbar select{margin:0;padding:8px 10px}
.cgroup{--gc:var(--gcol);margin-top:22px}.cgroup[hidden]{display:none}
.cgroup .sec-h{cursor:pointer;user-select:none}.cgroup .sec-h:after{content:"\\2304";margin-left:6px;font-size:16px;color:var(--mut);transition:transform .35s var(--ease)}.cgroup.collapsed .sec-h:after{transform:rotate(-90deg)}
.cgroup.collapsed .cbody{display:none}
.cmd{border:1px solid var(--line);border-radius:14px;margin:8px 0;background:linear-gradient(160deg,rgba(255,255,255,.04),rgba(255,255,255,.01));transition:border-color .25s,box-shadow .25s}
.cmd[hidden]{display:none}.cmd[open]{border-color:rgba(var(--gc),.55);box-shadow:0 10px 30px -16px rgba(var(--gc),.6)}
.cmd summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;gap:3px;padding:12px 44px 12px 14px;position:relative}
.cmd summary::-webkit-details-marker{display:none}
.cmd summary .go{position:absolute;right:12px;top:50%;margin-top:-14px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:9px;color:rgb(var(--gc));background:rgba(var(--gc),.12);transition:transform .3s var(--ease)}
.cmd[open] summary .go{transform:rotate(90deg)}
.cmd .c1{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cmd .cd{color:var(--mut);font-size:13px}
.perm{display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#e6c36a;background:rgba(230,195,106,.1);border:1px solid rgba(230,195,106,.25);padding:1px 8px;border-radius:999px}
.cmd form{padding:2px 14px 14px;border-top:1px solid var(--line)}
.cmd .al{font-size:12px;color:#6c707b;margin-top:10px}
.cmd .acts{display:flex;gap:8px;margin-top:14px;align-items:center}.cmd .acts .btn{margin:0;width:auto;flex:1;padding:11px 18px;font-size:15px;background:linear-gradient(135deg,rgb(var(--gc)),rgba(var(--gc),.7));box-shadow:0 10px 26px -12px rgba(var(--gc),.8)}
.cmd .acts .ghost{padding:11px 14px}
.cmd .none{margin:12px 0 0;color:var(--mut);font-size:13px}
.cmd.lock summary{opacity:.7}
.note{display:flex;align-items:center;gap:10px;color:var(--mut);font-size:13px;margin:8px 0;padding:10px 14px;border:1px dashed var(--line);border-radius:12px}
.rel{display:flex;align-items:center;gap:12px;margin:12px 0;padding:12px 14px;border-radius:14px;border:1px solid rgba(var(--gc),.4);background:rgba(var(--gc),.08);color:#fff}

/* member search, embed preview, action cards */
.acard{scroll-margin-top:76px;overflow:visible}.acard h3{font-size:16px;text-transform:none;letter-spacing:0;color:#fff;margin-bottom:2px}.acard>p{margin:0 0 4px;color:var(--mut);font-size:13px}
.acard .btn{margin-top:16px;max-width:none;padding:12px 20px;font-size:15px}
.acard .btn.danger{background:linear-gradient(135deg,#ed4245,#b3272b);box-shadow:0 10px 30px -12px rgba(237,66,69,.8)}
.mem{position:relative;display:block}.mres{position:absolute;left:0;right:0;top:100%;z-index:7;margin-top:4px;display:block;background:#14161b;border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 14px 34px -10px rgba(0,0,0,.7)}.mres:empty{display:none}
.mres button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;background:0;border:0;color:#e8eaee;font:inherit;text-align:left;cursor:pointer}.mres button:hover{background:rgba(var(--rgb),.16)}
.mres img{width:24px;height:24px;border-radius:50%}.mres small{margin:0 0 0 auto}.pick{display:block;margin-top:5px;font-size:12px;color:var(--c)}
.pvwrap{margin-top:16px;max-width:540px}.pvc{margin-bottom:6px;color:#dcdee3;white-space:pre-wrap;word-break:break-word}
.pv{display:flex;border-radius:8px;overflow:hidden;background:#2b2d31;color:#dcdee3;font-size:14px}.pv:before{content:"";width:4px;flex:none;background:var(--ec,#5865F2)}
.pvb{padding:10px 14px 12px;min-width:0;flex:1;overflow:hidden;word-break:break-word}.pvb>div:empty{display:none}.pvb img[hidden]{display:none}
.pvth{float:right;width:64px;height:64px;border-radius:6px;object-fit:cover;margin:2px 0 8px 12px}.pva{font-size:13px;font-weight:600;margin-bottom:4px;color:#fff}
.pvt{font-weight:700;color:#fff;margin-bottom:4px;font-size:15px}.pvd{white-space:pre-wrap}.pvf{display:grid;gap:8px;margin-top:8px}.pvf b{display:block;font-size:13px;color:#fff}.pvf span{white-space:pre-wrap}
.pvi{display:block;max-width:100%;border-radius:6px;margin-top:10px}.pvft{margin-top:8px;font-size:12px;color:#a3a6ae;clear:both}

/* palette + snackbar */
.pal{position:fixed;inset:0;z-index:40;display:flex;justify-content:center;align-items:flex-start;padding:12vh 14px 0;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .2s}.pal.open{opacity:1;pointer-events:auto}
.pal>div{width:100%;max-width:560px;border-radius:18px;background:#14161b;border:1px solid var(--line);box-shadow:0 30px 80px -20px #000;overflow:hidden;transform:translateY(-10px);transition:transform .25s var(--ease)}.pal.open>div{transform:none}
.pal input{margin:0;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:16px 18px;font-size:16px;background:transparent}.pal input:focus{box-shadow:none;background:transparent}
.pl{max-height:50vh;overflow-y:auto}.pl a{display:flex;align-items:baseline;gap:10px;padding:10px 18px;color:#e3e5ea}.pl a b{font-weight:600;white-space:nowrap}.pl a span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#7f838e;font-size:13px}
.pl a em{font-style:normal;font-size:11px;color:var(--c);background:rgba(var(--rgb),.14);padding:1px 8px;border-radius:999px}.pl a.on{background:rgba(var(--rgb),.16)}
.pl p{padding:18px;color:var(--mut);margin:0;text-align:center}
#cp{position:fixed;left:50%;bottom:90px;z-index:50;transform:translate(-50%,20px);opacity:0;background:#1c1f26;border:1px solid rgba(var(--rgb),.6);color:#fff;padding:10px 18px;border-radius:999px;font-size:13px;max-width:90vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:all .3s var(--ease);pointer-events:none;box-shadow:0 10px 30px -10px rgba(var(--rgb),.8)}
#cp.show{opacity:1;transform:translate(-50%,0)}#cp.err{border-color:#ed4245;box-shadow:0 10px 30px -10px rgba(237,66,69,.8)}

@keyframes rise{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes drift{from{transform:translate3d(0,0,0) scale(1)}to{transform:translate3d(-50px,70px,0) scale(1.2)}}
@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes widen{from{width:0}}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(var(--rgb),.55)}100%{box-shadow:0 0 0 11px rgba(var(--rgb),0)}}
@keyframes pulseg{0%{box-shadow:0 0 0 0 rgba(61,220,132,.6)}100%{box-shadow:0 0 0 9px rgba(61,220,132,0)}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes toast{0%{opacity:0;transform:translateY(-12px) scale(.96)}10%{opacity:1;transform:none}85%{opacity:1}100%{opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes shine{from{background-position:0 0}to{background-position:200% 0}}
@keyframes ripple{to{transform:scale(5);opacity:0}}
@keyframes barup{from{transform:translateY(100%);opacity:0}to{transform:none;opacity:1}}
@keyframes sheen{0%,60%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
@keyframes out{to{opacity:0;transform:translateY(8px)}}
body.leaving .wrap{animation:out .17s ease forwards}
@media(min-width:700px){.stats{grid-template-columns:repeat(4,1fr)}.grid{grid-template-columns:repeat(3,1fr)}}
@media(min-width:960px){
.drawer{transform:none!important;width:272px;max-width:none;z-index:8;background:rgba(13,14,18,.9);backdrop-filter:blur(14px)}
.bd,.top #mb,.dh button{display:none!important}
body:has(.drawer) .wrap{max-width:none;margin-left:272px;padding:0 0 120px}
body:has(.drawer) .wrap>.top{margin:0 0 10px;padding:12px 32px}
body:has(.drawer) .main{max-width:1040px;margin:0 auto;padding:0 32px}
body:has(.drawer) .bar{left:272px}
.runbar{top:64px}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}`;

const SCRIPT = `<script>(function(){
var $=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var cp=document.createElement('div');cp.id='cp';document.body.appendChild(cp);var cpT;
function say(t,err){cp.textContent=t;cp.className=(err?'err ':'')+'show';clearTimeout(cpT);cpT=setTimeout(function(){cp.classList.remove('show')},err?4200:2200)}

/* sidebar */
var D=$('#dr'),B=$('#bd');
function openD(v){D.classList.toggle('open',v);B.classList.toggle('open',v);document.body.classList.toggle('lock',v)}
if($('#mb')){$('#mb').onclick=function(){openD(true)};$('#mx').onclick=function(){openD(false)};B.onclick=function(){openD(false)}}
var cur=$('.nv.cur');if(cur&&D&&D.scrollHeight>D.clientHeight)D.scrollTop=Math.max(0,cur.offsetTop-120);

/* command palette (Ctrl/Cmd+K or /) */
var pal=$('#pal'),pi=$('#pi'),pl=$('#pl'),P=window.PAL||[],sel=0;
function palRender(){var t=pi.value.trim().toLowerCase(),list=P.filter(function(x){return !t||x.s.indexOf(t)>-1}).slice(0,40);pl.innerHTML='';sel=0;
if(!list.length){var e=document.createElement('p');e.textContent='Nothing found';pl.appendChild(e);return}
list.forEach(function(x,i){var a=document.createElement('a');a.href=x.h;if(!i)a.className='on';var b=document.createElement('b');b.textContent=x.n;var s=document.createElement('span');s.textContent=x.d;var k=document.createElement('em');k.textContent=x.k;a.appendChild(b);a.appendChild(s);a.appendChild(k);a.addEventListener('click',function(){palOpen(false)});pl.appendChild(a)})}
function palOpen(v){if(!pal)return;pal.classList.toggle('open',v);if(v){pi.value='';palRender();setTimeout(function(){pi.focus()},40)}}
function palMove(d){var l=$$('#pl a');if(!l.length)return;l[sel].classList.remove('on');sel=(sel+d+l.length)%l.length;l[sel].classList.add('on');l[sel].scrollIntoView({block:'nearest'})}
if(pal){pi.addEventListener('input',palRender);pal.addEventListener('click',function(e){if(e.target===pal)palOpen(false)});
if($('#pb'))$('#pb').onclick=function(){palOpen(true)};
document.addEventListener('keydown',function(e){var open=pal.classList.contains('open'),tag=(e.target.tagName||'').toLowerCase();
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palOpen(!open)}
else if(e.key==='/'&&!open&&tag!=='input'&&tag!=='textarea'&&tag!=='select'){e.preventDefault();palOpen(true)}
else if(open&&e.key==='Escape')palOpen(false);
else if(open&&e.key==='ArrowDown'){e.preventDefault();palMove(1)}
else if(open&&e.key==='ArrowUp'){e.preventDefault();palMove(-1)}
else if(open&&e.key==='Enter'){var l=$$('#pl a');if(l[sel]){e.preventDefault();l[sel].click()}}})}
else document.addEventListener('keydown',function(e){if(e.key==='Escape')openD(false)});

/* overview: search + group chips */
var q=$('#q');
function apply(){var on=$('.gchips .on'),g=on?on.dataset.g:'',t=q?q.value.trim().toLowerCase():'',vis=0;
$$('.sys[data-g]').forEach(function(s){s.hidden=!((!g||s.dataset.g===g)&&(!t||s.dataset.s.indexOf(t)>-1))});
$$('.sec').forEach(function(s){var h=!s.querySelector('.sys:not([hidden])');s.hidden=h;if(!h)vis++});
var n=$('#none');if(n)n.hidden=vis>0}
$$('.gchips button').forEach(function(b){b.onclick=function(){$$('.gchips button').forEach(function(x){x.classList.toggle('on',x===b)});apply()}});
if(q)q.oninput=apply;

/* command center: search + category chips + collapsible groups */
var cq=$('#cq');
function capply(){var t=cq?cq.value.trim().toLowerCase():'',on=$('.cchips .on'),g=on?on.dataset.c:'',vis=0;
$$('.cmd[data-s]').forEach(function(r){r.hidden=!!t&&r.dataset.s.indexOf(t)<0});
$$('.cgroup').forEach(function(c){var has=!!c.querySelector('.cmd:not([hidden])');c.hidden=!has||(!!g&&c.dataset.c!==g);if(!c.hidden){vis++;if(t||g)c.classList.remove('collapsed')}});
var n=$('#cnone');if(n)n.hidden=vis>0}
if(cq)cq.oninput=capply;
$$('.cchips button').forEach(function(b){b.onclick=function(){$$('.cchips button').forEach(function(x){x.classList.toggle('on',x===b)});capply()}});
$$('.cgroup .sec-h').forEach(function(h){h.onclick=function(){h.parentNode.classList.toggle('collapsed')}});
function openHash(){var id=location.hash.slice(1),el=id&&document.getElementById(id);
if(el&&el.tagName==='DETAILS'){var g=el.closest('.cgroup');if(g)g.classList.remove('collapsed');el.open=true;setTimeout(function(){el.scrollIntoView({block:'center'})},60)}}
window.addEventListener('hashchange',openHash);openHash();

/* run-in channel (remembered) */
var rc=$('#runch');
if(rc){try{var sv=localStorage.getItem('runch');if(sv&&rc.querySelector('option[value="'+sv+'"]'))rc.value=sv}catch(e){}
rc.addEventListener('change',function(){try{localStorage.setItem('runch',rc.value)}catch(e){}})}
$$('form[data-run]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();
if(!rc||!rc.value){say('Pick a channel to run in first',1);return}
f.elements.channel.value=rc.value;
var b=f.querySelector('.btn'),l=b.innerHTML;b.disabled=true;b.innerHTML='<span class=sp></span>Running\\u2026';
fetch(f.action,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Requested-With':'fetch'},body:new URLSearchParams(new FormData(f)).toString()})
.then(function(r){return r.json()}).then(function(d){say((d.ok?'\\u2713 ':'\\u2715 ')+d.m,!d.ok)}).catch(function(){say('Network error, try again',1)})
.then(function(){b.disabled=false;b.innerHTML=l})})});

/* misc */
$$('[data-count]').forEach(function(el){var to=+el.dataset.count,t0=performance.now();
(function step(t){var p=Math.min(1,(t-t0)/1000),e=1-Math.pow(1-p,3);el.textContent=Math.round(to*e).toLocaleString();if(p<1)requestAnimationFrame(step)})(t0)});
var t=$('.toast');if(t){t.onclick=function(e){if(e.target.tagName!=='A')t.classList.add('out')};if(!t.classList.contains('keep'))setTimeout(function(){t.classList.add('out')},3200)}
$$('.mem').forEach(function(w){var hid=w.querySelector('input[type=hidden]'),inp=w.querySelector('.ms'),res=w.querySelector('.mres'),pk=w.querySelector('.pick'),tm;
function clr(){res.innerHTML=''}
inp.addEventListener('input',function(){var v=inp.value.trim();hid.value=/^[0-9]{17,20}$/.test(v)?v:'';pk.textContent=hid.value?'Using ID '+hid.value:'';clearTimeout(tm);if(v.length<1||hid.value){clr();return}
tm=setTimeout(function(){fetch(w.dataset.url+'?q='+encodeURIComponent(v),{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(l){clr();l.forEach(function(u){var b=document.createElement('button');b.type='button';if(u.av){var im=document.createElement('img');im.src=u.av;im.alt='';b.appendChild(im)}var s=document.createElement('span');s.textContent=u.name;b.appendChild(s);var sm=document.createElement('small');sm.textContent=u.user;b.appendChild(sm);b.onclick=function(ev){ev.preventDefault();ev.stopPropagation();hid.value=u.id;inp.value=u.name;pk.textContent='Selected: '+u.user;clr()};res.appendChild(b)})}).catch(clr)},250)});
document.addEventListener('click',function(e){if(!w.contains(e.target))clr()})});
var pv=$('#pv');if(pv){var F=pv.closest('form'),NL=String.fromCharCode(10);
var gv=function(n){return F.elements[n]?F.elements[n].value:''},st=function(k,v){var el=pv.querySelector('[data-e='+k+']');if(el)el.textContent=v},im2=function(k,v){var el=pv.querySelector('[data-e='+k+']');if(el){el.hidden=!/^https?:/i.test(v);if(!el.hidden)el.src=v}};
function up(){pv.style.setProperty('--ec',gv('color')||'#5865F2');st('author',gv('author'));st('title',gv('title'));st('desc',gv('description'));st('content',gv('content'));
st('footer',gv('footer')+(F.elements.stamp&&F.elements.stamp.checked?(gv('footer')?' \\u2022 ':'')+'Today':''));im2('image',gv('image'));im2('thumb',gv('thumbnail'));
var fb=pv.querySelector('[data-e=fields]');fb.innerHTML='';gv('fields').split(NL).slice(0,10).forEach(function(l){var p=l.split('|');if(p.length<2||!p[0].trim()||!p[1].trim())return;var d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');b.textContent=p[0].trim();s.textContent=p[1].trim();d.appendChild(b);d.appendChild(s);fb.appendChild(d)})}
F.addEventListener('input',up);F.addEventListener('change',up);up()}
$$('form[data-a]').forEach(function(f){f.addEventListener('submit',function(e){if(f.dataset.confirm&&!confirm(f.dataset.confirm)){e.preventDefault();return}var b=f.querySelector('.btn');if(b){b.dataset.l=b.textContent;b.disabled=true;b.innerHTML='<span class=sp></span>Working\\u2026'}})});
var f=$('form[data-f]');if(f){f.addEventListener('input',function(){f.classList.add('dirty')});
f.addEventListener('submit',function(){f.dataset.sub=1;var b=f.querySelector('.bar button');b.disabled=true;b.innerHTML='<span class=sp></span>Saving\\u2026'})}
document.addEventListener('click',function(e){var c=e.target.closest('[data-copy]');
if(c&&navigator.clipboard)navigator.clipboard.writeText(c.dataset.copy).then(function(){say('Copied '+c.dataset.copy)}).catch(function(){})});
document.addEventListener('pointerdown',function(e){var b=e.target.closest('.bar button,.btn,.sys');if(!b||b.disabled)return;
var r=b.getBoundingClientRect(),s=document.createElement('span');s.className='rp';s.style.left=(e.clientX-r.left)+'px';s.style.top=(e.clientY-r.top)+'px';b.appendChild(s);setTimeout(function(){s.remove()},650)});
document.addEventListener('pointermove',function(e){var s=e.target.closest&&e.target.closest('.sys,.card');if(!s)return;var r=s.getBoundingClientRect();s.style.setProperty('--mx',(e.clientX-r.left)+'px');s.style.setProperty('--my',(e.clientY-r.top)+'px')});
document.addEventListener('click',function(e){var a=e.target.closest('a[href]');
if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.button||a.target||a.origin!==location.origin||(a.hash&&a.pathname===location.pathname))return;
e.preventDefault();document.body.classList.add('leaving');setTimeout(function(){location.href=a.href},170)});
window.addEventListener('pageshow',function(){document.body.classList.remove('leaving');$$('form[data-a] .btn').forEach(function(b){if(b.dataset.l){b.disabled=false;b.textContent=b.dataset.l}})});
window.addEventListener('beforeunload',function(e){var f=$('form[data-f]');if(f&&f.classList.contains('dirty')&&!f.dataset.sub){e.preventDefault();e.returnValue=''}});
})()</script>`;

module.exports = { CSS, SCRIPT };
