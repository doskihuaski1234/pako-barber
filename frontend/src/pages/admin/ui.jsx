export const Err = ({ children }) => (children ? <p className="err" role="alert">{children}</p> : null);
export const Status = ({ s }) => <span className={'badge ' + s}>{s}</span>;
export const Card = ({ label, value, sub, testid }) => <div className="stat"><span>{label}</span><b data-testid={testid}>{value}</b>{sub && <small>{sub}</small>}</div>;
export const Loading = ({ l, e }) => (l ? <p className="hint">Cargando…</p> : e ? <p className="err">{e}</p> : null);
