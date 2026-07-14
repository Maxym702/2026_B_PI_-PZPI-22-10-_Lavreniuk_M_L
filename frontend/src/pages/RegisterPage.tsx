import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../hooks/useAuth';
import { ApiErrorLike } from '../api/client';

const MIN_AGE = 14;

interface FieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  phone?: string;
  birthDate?: string;
}

function isAtLeastMinAge(value: string): boolean {
  const birthDate = new Date(value);
  if (Number.isNaN(birthDate.getTime())) return false;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - MIN_AGE);
  return birthDate <= cutoff;
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};

    if (!firstName.trim()) errors.firstName = "Вкажіть ім'я";
    if (!lastName.trim()) errors.lastName = 'Вкажіть прізвище';

    if (!email.trim()) {
      errors.email = "Вкажіть email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Некоректний формат email';
    }

    if (!password) {
      errors.password = 'Вкажіть пароль';
    } else if (password.length < 8) {
      errors.password = 'Пароль має містити щонайменше 8 символів';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Підтвердіть пароль';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Паролі не збігаються';
    }

    if (birthDate) {
      const parsed = new Date(birthDate);
      if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
        errors.birthDate = 'Дата народження має бути в минулому';
      } else if (!isAtLeastMinAge(birthDate)) {
        errors.birthDate = `Вам має бути щонайменше ${MIN_AGE} років`;
      }
    }

    return errors;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setApiError('');

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        phone: phone || undefined,
        birthDate: birthDate || undefined,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      // client.ts already attaches a human-readable userMessage to every rejected request.
      const message = (err as Partial<ApiErrorLike>).userMessage ?? 'Не вдалося зареєструватися';
      setApiError(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-md rounded-xl border-[0.5px] border-border bg-card p-8 shadow-none">
        <h1 className="mb-1 text-center text-xl font-medium text-text-primary">Молодіжний центр</h1>
        <p className="mb-6 text-center text-sm text-text-secondary">Реєстрація нового члена</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Ім'я"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              error={fieldErrors.firstName}
              required
              autoComplete="given-name"
            />
            <Input
              label="Прізвище"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              error={fieldErrors.lastName}
              required
              autoComplete="family-name"
            />
          </div>

          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fieldErrors.email}
            required
            autoComplete="email"
          />

          <Input
            label="Пароль"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            required
            autoComplete="new-password"
          />

          <Input
            label="Підтвердження пароля"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={fieldErrors.confirmPassword}
            required
            autoComplete="new-password"
          />

          <Input
            label="Телефон (необов'язково)"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            error={fieldErrors.phone}
            placeholder="+380 XX XXX XX XX"
          />

          <Input
            label="Дата народження (необов'язково)"
            type="date"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            error={fieldErrors.birthDate}
          />

          {apiError && <p className="text-sm text-danger-badge-fg">{apiError}</p>}

          <Button type="submit" isLoading={isLoading} className="w-full">
            Зареєструватися
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-secondary">
          Вже маєте акаунт?{' '}
          <Link to="/login" className="text-accent hover:underline">
            Увійти
          </Link>
        </p>
      </div>
    </div>
  );
}
