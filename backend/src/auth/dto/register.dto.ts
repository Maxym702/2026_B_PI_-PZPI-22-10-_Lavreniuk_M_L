import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { MinimumAge } from '../../common/validators/minimum-age.validator';

export class RegisterDto {
  @ApiProperty({ example: 'member@example.com' })
  @IsEmail({}, { message: 'Некоректний формат email' })
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'StrongPass123', minLength: 8, maxLength: 64 })
  @IsString()
  @MinLength(8, { message: 'Пароль має містити щонайменше 8 символів' })
  @MaxLength(64)
  password!: string;

  @ApiProperty({ example: 'Іван', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Петренко', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName!: string;

  @ApiPropertyOptional({ example: '+380671234567', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ example: '2000-05-15', description: 'ISO date; вік має бути щонайменше 14 років' })
  @IsOptional()
  @IsDateString()
  @MinimumAge(14, { message: 'Вам має бути щонайменше 14 років' })
  birthDate?: string;
}
