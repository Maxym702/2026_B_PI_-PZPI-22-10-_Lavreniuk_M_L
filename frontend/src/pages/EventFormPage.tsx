import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/ToastProvider';
import { useApiError } from '../hooks/useApiError';
import { EventForm } from '../components/events/EventForm';
import { createEvent, fetchEvent, updateEvent, CreateEventPayload } from '../api/events.api';
import { EventItem } from '../types/api';

export function EventFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { showError } = useApiError();
  const [event, setEvent] = useState<EventItem | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (id) {
      fetchEvent(id)
        .then(setEvent)
        .catch(showError)
        .finally(() => setIsLoading(false));
    }
  }, [id, showError]);

  const handleSubmit = useCallback(
    async (payload: CreateEventPayload) => {
      setIsSubmitting(true);
      try {
        if (id) {
          await updateEvent(id, payload);
          showToast('success', 'Захід оновлено');
          navigate(`/events/${id}`);
        } else {
          const created = await createEvent(payload);
          showToast('success', 'Захід створено');
          navigate(`/events/${created.id}`);
        }
      } catch (error) {
        showError(error);
      } finally {
        setIsSubmitting(false);
      }
    },
    [id, navigate, showToast, showError],
  );

  if (isLoading) return <Spinner size="lg" />;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-medium text-text-primary">{isEditing ? 'Редагування заходу' : 'Новий захід'}</h1>
      <Card>
        <EventForm initial={event} onSubmit={handleSubmit} isSubmitting={isSubmitting} />
      </Card>
    </div>
  );
}
