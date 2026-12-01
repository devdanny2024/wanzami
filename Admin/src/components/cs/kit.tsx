import type { ReactNode } from 'react';

// Compatibility exports for existing admin screens, styled by the Cinema system.
export function CsLogo({className=''}:{className?:string}){return <img src="/brand/mark.png" alt="Wanzami" className={`cs-logo ${className}`}/>;}
export function CsSlug({children,className='',size=14}:{children:ReactNode;className?:string;size?:number}){return <p className={`cs-label ${className}`} style={{fontSize:Math.max(size,12)}}>{children}</p>;}
export function CsBox({children,className='',shadow=true,panel=false}:{children:ReactNode;className?:string;shadow?:boolean;panel?:boolean}){return <div className={`cs-box ${className}`} data-raised={shadow} data-panel={panel}>{children}</div>;}
export function CsStamp({children}:{children:ReactNode}){return <span className="cs-badge">{children}</span>;}
export function CsSticker({children}:{children:ReactNode}){return <span className="cs-badge cs-badge-accent">{children}</span>;}
export function CsButton({children,onClick,variant='ink',disabled=false,type='button',className=''}:{children:ReactNode;onClick?:()=>void;variant?:'ink'|'rust'|'outline';disabled?:boolean;type?:'button'|'submit';className?:string}){return <button type={type} onClick={onClick} disabled={disabled} className={`cs-button ${className}`} data-variant={variant}>{children}</button>;}
export function CsPageHeader({title,chip,slug,actions}:{title:string;chip?:string;slug?:string;actions?:ReactNode}){return <div className="cs-page-header"><div>{slug&&<p className="cs-label">{slug}</p>}<div className="cs-heading-row"><h1>{title}</h1>{chip&&<span className="cs-badge">{chip}</span>}</div></div>{actions&&<div className="cs-page-actions">{actions}</div>}</div>;}
export function CsStat({label,value,hint}:{label:string;value:string;hint?:string}){return <div className="cs-stat"><p className="cs-label">{label}</p><p className="cs-stat-value">{value}</p>{hint&&<p className="cs-stat-hint">{hint}</p>}</div>;}
export function CsEmpty({slug,body}:{slug:string;body:string}){return <div className="cs-empty"><h3>{slug}</h3><p>{body}</p></div>;}
export function CsTag({label,tone='neutral'}:{label:string;tone?:'good'|'bad'|'pending'|'neutral'}){return <span className="cs-tag" data-tone={tone}>{label}</span>;}
export type CsColumn<T>={key:string;header:string;cell:(row:T)=>ReactNode;align?:'left'|'right'};
export function CsTable<T>({columns,rows,rowKey,loading=false,emptySlug='Nothing here yet',emptyBody='No records to show.'}:{columns:CsColumn<T>[];rows:T[];rowKey:(row:T)=>string;loading?:boolean;emptySlug?:string;emptyBody?:string}){
 if(loading)return <div className="cs-table-skeleton" role="status" aria-label="Loading records">{[0,1,2,3].map(i=><div key={i}/>)}</div>;
 if(!rows.length)return <CsEmpty slug={emptySlug} body={emptyBody}/>;
 return <div className="cs-table-scroll" tabIndex={0} aria-label="Records table"><table className="cs-table"><thead><tr>{columns.map(col=><th key={col.key} style={{textAlign:col.align||'left'}}>{col.header}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={rowKey(row)}>{columns.map(col=><td key={col.key} style={{textAlign:col.align||'left'}}>{col.cell(row)}</td>)}</tr>)}</tbody></table></div>;
}
