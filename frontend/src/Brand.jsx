import facade from "./facade.svg";

export function Brand() {
  return (
    <div className="brand">
      <span>ZEVS</span>
      <small>HOTEL CRM</small>
    </div>
  );
}

export function Facade() {
  return <img className="facade" src={facade} alt="" />;
}
