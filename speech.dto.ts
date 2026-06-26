import { IsIn, IsOptional } from 'class-validator';

export class SpeechToSignDto {
    @IsOptional()
    @IsIn(['en', 'ar'])
    language?: string;
}
