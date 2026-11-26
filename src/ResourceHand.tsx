import { LockKeyhole, Shield } from 'lucide-react';
import { Bundle, LABELS, RESOURCES } from '../shared/types';
import { ResourceIcon } from './components';

interface Props {
  resources: Bundle;
  developmentCount: number;
  waiting: boolean;
  onOpenDevelopment: () => void;
}

export default function ResourceHand({ resources, developmentCount, waiting, onOpenDevelopment }: Props) {
  const total = RESOURCES.reduce((sum, resource) => sum + resources[resource], 0);
  return <section className={`resource-hand${waiting ? ' is-waiting' : ''}`} aria-label="Tu mano de recursos">
    <div className="resource-hand__heading">
      <h2>Tu mano <span><LockKeyhole size={11}/> Privada</span></h2>
      <span>{total} {total === 1 ? 'carta de recursos' : 'cartas de recursos'}</span>
    </div>
    <div className="resource-hand__cards" tabIndex={0} aria-label="Cartas de recursos y desarrollo">
      {RESOURCES.map(resource => <article key={resource}
        className={`resource-hand__card resource-hand__card--${resource}${resources[resource] ? ' is-owned' : ' is-empty'}`}
        aria-label={`${LABELS[resource]}: ${resources[resource]} ${resources[resource] === 1 ? 'carta' : 'cartas'}`}>
        <div className="resource-hand__art" aria-hidden="true"/>
        <span className="resource-hand__emblem" aria-hidden="true"><ResourceIcon type={resource} size={13}/></span>
        <div className="resource-hand__footer"><span>{LABELS[resource]}</span>
          <strong key={resources[resource]} className="resource-hand__quantity">{resources[resource]}</strong>
        </div>
      </article>)}
      <button className={`resource-hand__card resource-hand__card--development${developmentCount ? ' is-owned' : ''}`}
        onClick={onOpenDevelopment} aria-label={`Desarrollo: ${developmentCount} ${developmentCount === 1 ? 'carta' : 'cartas'}. Abrir cartas de desarrollo`}>
        <div className="resource-hand__art" aria-hidden="true"/>
        <span className="resource-hand__emblem" aria-hidden="true"><Shield size={13}/></span>
        <div className="resource-hand__footer"><span>Desarrollo</span><strong className="resource-hand__quantity">{developmentCount}</strong></div>
      </button>
    </div>
  </section>;
}
