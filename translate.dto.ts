import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class TranslateDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(1000, { message: 'Text cannot exceed 1000 characters' })
    text: string;

    @IsOptional()
    @IsIn(['en', 'ar'])
    language?: string;
}
