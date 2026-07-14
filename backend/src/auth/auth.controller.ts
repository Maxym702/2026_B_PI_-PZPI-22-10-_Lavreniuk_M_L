import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @HttpCode(HttpStatus.CREATED)
  @Post('register')
  @ApiOperation({
    summary: 'Самостійна реєстрація нового члена центру',
    description:
      'Публічний ендпоінт (без авторизації). Створює обліковий запис з роллю member, ' +
      'профіль члена та одразу авторизує користувача — так само, як /auth/login.',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 201, description: 'Обліковий запис і профіль члена створено, повернуто токени' })
  @ApiResponse({ status: 409, description: 'Користувач з таким email вже існує' })
  @ApiResponse({ status: 400, description: 'Помилка валідації (email, пароль, вік тощо)' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Вхід за email та паролем' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'Успішний вхід, повернуто токени' })
  @ApiResponse({ status: 401, description: 'Невірний email або пароль' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Оновлення access-токена за refresh-токеном' })
  @ApiBody({ type: RefreshTokenDto })
  @ApiResponse({ status: 200, description: 'Видано нову пару токенів' })
  @ApiResponse({ status: 401, description: 'Недійсний токен оновлення' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  @ApiOperation({ summary: 'Відкликання refresh-токена (вихід)' })
  @ApiBody({ type: RefreshTokenDto })
  @ApiResponse({ status: 204, description: 'Токен відкликано' })
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.authService.logout(dto.refreshToken);
  }
}
