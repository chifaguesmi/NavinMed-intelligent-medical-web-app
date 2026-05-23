'use client';

import { useState } from 'react';
import {Button} from '@/components/ui/Button';
import {Card} from '@/components/ui/Card';

export default function AideDecisionForm() {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const decisions = [
    {
      id: 'option1',
      title: 'Option 1',
      description: 'Description de l\'option 1',
    },
    {
      id: 'option2',
      title: 'Option 2',
      description: 'Description de l\'option 2',
    },
  ];

  return (
    <div className="max-w-2xl mx-auto">
      <div className="space-y-4">
        {decisions.map((decision) => (
          <Card
            key={decision.id}
            className={`cursor-pointer transition-all ${
              selectedOption === decision.id
                ? 'border-navin-primary bg-navin-light'
                : ''
            }`}
            onClick={() => setSelectedOption(decision.id)}
          >
            <h3 className="font-semibold text-navin-dark">{decision.title}</h3>
            <p className="text-slate-600 mt-2">{decision.description}</p>
          </Card>
        ))}
      </div>

      {selectedOption && (
        <div className="mt-8">
          <Button className="btn-navin">
            Confirmer le choix
          </Button>
        </div>
      )}
    </div>
  );
}
