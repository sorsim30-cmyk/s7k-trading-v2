export type Bar={time:number,open:number,high:number,low:number,close:number,volume?:number};
export type Diagnostic={line:number,message:string,severity:"error"|"warning"};
export type Signal={side:"BUY"|"SELL",price:number,barTime:number,reason:string};
export type RiskPlan={entry:number,stop:number,tp1:number,tp2:number,rr:number,side:"BUY"|"SELL"};
type Token={type:"id"|"number"|"string"|"op"|"eof",value:string,line:number};
type Expr={kind:"num",value:number}|{kind:"str",value:string}|{kind:"var",name:string}|{kind:"call",name:string,args:Expr[]}|{kind:"unary",op:string,arg:Expr}|{kind:"binary",op:string,left:Expr,right:Expr};
type Stmt={kind:"call",name:string,args:Expr[],line:number}|{kind:"assign",name:string,expr:Expr,line:number}|{kind:"signal",side:"BUY"|"SELL",condition:Expr,line:number};
const builtins=["indicator","study","plot","sma","ema","rsi","atr","crossover","crossunder","highest","lowest","abs","min","max","close","open","high","low","volume"];
function lex(src:string):{tokens:Token[],errors:Diagnostic[]}{
 const tokens:Token[]=[];const errors:Diagnostic[]=[];let i=0,line=1;
 while(i<src.length){const c=src[i];if(c==="\n"){line++;i++;continue}if(/\s/.test(c)){i++;continue}
 if(c==="/"&&src[i+1]==="/"){while(i<src.length&&src[i]!=="\n")i++;continue}
 if(c==="#" ){while(i<src.length&&src[i]!=="\n")i++;continue}
 if(c==='"'||c==="'"){const q=c,start=i++;let val="";while(i<src.length&&src[i]!==q){if(src[i]==="\n")line++;if(src[i]==="\\"&&i+1<src.length){i++;val+=src[i++]}else val+=src[i++]}if(src[i]!==q)errors.push({line,message:"Unterminated string literal",severity:"error"});else i++;tokens.push({type:"string",value:val,line});continue}
 if(/[0-9]/.test(c)||c==="."&&/[0-9]/.test(src[i+1]||"")){let s=i++;while(i<src.length&&/[0-9.]/.test(src[i]))i++;tokens.push({type:"number",value:src.slice(s,i),line});continue}
 if(/[A-Za-z_]/.test(c)){let s=i++;while(i<src.length&&/[A-Za-z0-9_.]/.test(src[i]))i++;tokens.push({type:"id",value:src.slice(s,i),line});continue}
 const two=src.slice(i,i+2);if(["<=",">=","==","!=","&&","||"].includes(two)){tokens.push({type:"op",value:two,line});i+=2;continue}
 if("+-*/(),=<>!".includes(c)){tokens.push({type:"op",value:c,line});i++;continue}
 errors.push({line,message:`Unexpected character '${c}'`,severity:"error"});i++;
 }
 tokens.push({type:"eof",value:"",line});return{tokens,errors};
}
class Parser{
 i=0;constructor(public t:Token[],public errors:Diagnostic[]){}
 peek(){return this.t[this.i]} take(){return this.t[this.i++]}
 eat(v:string){if(this.peek().value===v){this.take();return true}return false}
 need(v:string){if(!this.eat(v))this.errors.push({line:this.peek().line,message:`Expected '${v}'`,severity:"error"})}
 parse():Stmt[]{const out:Stmt[]=[];while(this.peek().type!=="eof"){const before=this.i;const t=this.peek();if(t.type==="id"&&(t.value==="BUY"||t.value==="SELL")){this.take();const e=this.expression();out.push({kind:"signal",side:t.value as "BUY"|"SELL",condition:e,line:t.line})}
 else if(t.type==="id"){const id=this.take();if(this.eat("=")){out.push({kind:"assign",name:id.value,expr:this.expression(),line:id.line})}else if(this.eat("(")){const args=this.args();out.push({kind:"call",name:id.value,args,line:id.line})}else this.errors.push({line:id.line,message:`Expected assignment or function call after '${id.value}'`,severity:"error"})}
 else{this.errors.push({line:t.line,message:`Unexpected token '${t.value}'`,severity:"error"});this.take()}
 if(this.i===before)this.take();
 }return out}
 args():Expr[]{const a:Expr[]=[];if(this.eat(")"))return a;do{a.push(this.expression())}while(this.eat(","));this.need(")");return a}
 expression(min=0):Expr{let t=this.take();let left:Expr;
 if(t.type==="number")left={kind:"num",value:Number(t.value)};
 else if(t.type==="string")left={kind:"str",value:t.value};
 else if(t.type==="id"){if(this.eat("("))left={kind:"call",name:t.value,args:this.args()};else left={kind:"var",name:t.value}}
 else if(t.value==="("){left=this.expression();this.need(")")}
 else if(["!","-","+"].includes(t.value))left={kind:"unary",op:t.value,arg:this.expression(7)};
 else{this.errors.push({line:t.line,message:"Expected an expression",severity:"error"});left={kind:"num",value:NaN}}
 const prec:Record<string,number>={"||":1,"&&":2,"==":3,"!=":3,">":4,"<":4,">=":4,"<=":4,"+":5,"-":5,"*":6,"/":6};
 while((prec[this.peek().value]||0)>min){const op=this.take().value;const right=this.expression(prec[op]);left={kind:"binary",op,left,right}}
 return left}
}
type V=number|string|boolean|number[];
const arr=(x:V):number[]=>Array.isArray(x)?x:typeof x==="number"?[x]:[];
function evalExpr(e:Expr,env:Record<string,V>,bars:Bar[]):V{
 if(e.kind==="num"||e.kind==="str")return e.value;
 if(e.kind==="var"){if(e.name in env)return env[e.name];if(["close","open","high","low","volume"].includes(e.name))return bars.map(b=>Number((b as any)[e.name]||0));throw Error(`Unknown variable '${e.name}'`)}
 if(e.kind==="unary"){const x=evalExpr(e.arg,env,bars) as any;return e.op==="!"?!x:e.op==="-"?-Number(x):Number(x)}
 if(e.kind==="call"){const a=e.args.map(x=>evalExpr(x,env,bars));const x=arr(a[0] as V);const n=Math.max(1,Math.min(500,Number(a[1]??14)));
 switch(e.name){
 case "sma":return x.map((_,i)=>i+1<n?NaN:x.slice(i-n+1,i+1).reduce((s,v)=>s+v,0)/n);
 case "ema":{let prev=NaN;const k=2/(n+1);return x.map(v=>{prev=Number.isNaN(prev)?v:v*k+prev*(1-k);return prev})}
 case "rsi":{let avgG=0,avgL=0;return x.map((v,i)=>{if(i===0)return NaN;const d=v-x[i-1];avgG=(avgG*(n-1)+Math.max(0,d))/n;avgL=(avgL*(n-1)+Math.max(0,-d))/n;return avgL===0?100:100-100/(1+avgG/avgL)})}
 case "atr":{let prev=NaN;return bars.map((b,i)=>{const tr=Math.max(b.high-b.low,Number.isNaN(prev)?0:Math.abs(b.high-prev),Number.isNaN(prev)?0:Math.abs(b.low-prev));prev=b.close;return i<n?NaN:tr})}
 case "highest":return x.map((_,i)=>i+1<n?NaN:Math.max(...x.slice(i-n+1,i+1)));
 case "lowest":return x.map((_,i)=>i+1<n?NaN:Math.min(...x.slice(i-n+1,i+1)));
 case "abs":return x.map(Math.abs);
 case "min":return Math.min(Number(a[0]),Number(a[1]));
 case "max":return Math.max(Number(a[0]),Number(a[1]));
 case "crossover":case "crossunder":{const y=arr(a[1] as V);return x.map((v,i)=>i===0?false:e.name==="crossover"?v>y[i]&&x[i-1]<=y[i-1]:v<y[i]&&x[i-1]>=y[i-1])}
 default:throw Error(`Unknown function '${e.name}'`);
 }}
 const l=evalExpr(e.left,env,bars),r=evalExpr(e.right,env,bars);
 const A=Array.isArray(l)?l:[l],B=Array.isArray(r)?r:[r],len=Math.max(A.length,B.length);
 const fn=(a:any,b:any):any=>{switch(e.op){case "+":return Number(a)+Number(b);case "-":return Number(a)-Number(b);case "*":return Number(a)*Number(b);case "/":return Number(a)/Number(b);case ">":return a>b;case "<":return a<b;case ">=":return a>=b;case "<=":return a<=b;case "==":return a===b;case "!=":return a!==b;case "&&":return Boolean(a)&&Boolean(b);case "||":return Boolean(a)||Boolean(b)}};
 return len===1?fn(A[0],B[0]):Array.from({length:len},(_,i)=>fn(A[A.length===1?0:i],B[B.length===1?0:i])) as any;
}
export function compileS7K(source:string,bars:Bar[]){const l=lex(source);const p=new Parser(l.tokens,l.errors);const ast=p.parse();const diagnostics=[...l.errors];const plots:{name:string,values:number[]}[]=[];const signals:Signal[]=[];const env:Record<string,V>={};let title="S7K Indicator";
 for(const s of ast){try{
 if(s.kind==="assign"){env[s.name]=evalExpr(s.expr,env,bars);continue}
 if(s.kind==="signal"){const v=evalExpr(s.condition,env,bars);const a=Array.isArray(v)?v:[];const idx=a.length-1;if(Boolean(a[idx]))signals.push({side:s.side,price:bars.at(-1)?.close||0,barTime:bars.at(-1)?.time||0,reason:`${s.side} condition is true`});continue}
 if(s.name==="indicator"||s.name==="study"){if(typeof s.args[0]==="object"&&s.args[0]?.kind==="str")title=(s.args[0] as any).value;continue}
 if(s.name==="plot"){if(!s.args.length)throw Error("plot() requires an expression");const v=evalExpr(s.args[0],env,bars);plots.push({name:`Plot ${plots.length+1}`,values:arr(v as V)});continue}
 diagnostics.push({line:s.line,message:`Unknown statement '${s.name}'`,severity:"error"});
 }catch(e){diagnostics.push({line:s.line,message:e instanceof Error?e.message:String(e),severity:"error"})}}
 return {ok:!diagnostics.some(x=>x.severity==="error"),title,plots,signals,diagnostics,astSize:ast.length};
}
export function buildRiskPlan(side:"BUY"|"SELL",entry:number,atr:number,rr=2,atrMult=1.5):RiskPlan{
 const distance=Math.max(atr*atrMult,entry*0.0005);const stop=side==="BUY"?entry-distance:entry+distance;
 return {entry,stop,tp1:side==="BUY"?entry+distance*rr:entry-distance*rr,tp2:side==="BUY"?entry+distance*rr*1.5:entry-distance*rr*1.5,rr,side};
}
export function detectEmaCross(bars:Bar[],fast=9,slow=21):Signal|null{
 if(bars.length<slow+2)return null;const ema=(n:number)=>{let v=bars[0].close,k=2/(n+1);return bars.map((b,i)=>{v=i===0?b.close:b.close*k+v*(1-k);return v})};
 const a=ema(fast),b=ema(slow),i=bars.length-1; if(a[i]>b[i]&&a[i-1]<=b[i-1])return{side:"BUY",price:bars[i].close,barTime:bars[i].time,reason:`EMA ${fast} crossed above EMA ${slow}`};
 if(a[i]<b[i]&&a[i-1]>=b[i-1])return{side:"SELL",price:bars[i].close,barTime:bars[i].time,reason:`EMA ${fast} crossed below EMA ${slow}`};return null;
}
export const exampleScript=`// S7K Script v2
indicator("EMA Cross + RSI Filter")

fast = ema(close, 9)
slow = ema(close, 21)
momentum = rsi(close, 14)

plot(fast)
plot(slow)

BUY crossover(fast, slow) && momentum > 50
SELL crossunder(fast, slow) && momentum < 50
`;
