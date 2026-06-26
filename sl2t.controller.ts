import {
    Controller,
    Post,
    UploadedFile,
    UseInterceptors,
    Req,
    BadRequestException,
    Body,
    UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { Sl2tService } from './sl2t.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { HistoryService } from '../history/history.service';

@Controller('sl2t')
export class Sl2tController {
    private readonly mlUrl: string;

    constructor(
        private readonly sl2tService: Sl2tService,
        private readonly historyService: HistoryService,
        private readonly configService: ConfigService,
    ) {
        // Port 8001 is where we launched the LSTM app.py
        this.mlUrl = this.configService.get<string>('ML_LSTM_URL', 'http://127.0.0.1:8001/video-to-sign');
    }

    @Post('/predict')
    @UseGuards(JwtAuthGuard)
    @UseInterceptors(FileInterceptor('video'))
    async predictSign(
        @UploadedFile() file: Express.Multer.File,
        @Body('language') language: string,
        @Body('existingWords') existingWordsStr: string,
        @Req() req: any,
    ) {
        if (!file) {
            throw new BadRequestException('No video file provided');
        }

        const userId = req.user.userId;

        // Parse previously predicted words from the frontend array
        let existingWords: string[] = [];
        if (existingWordsStr) {
            try {
                existingWords = JSON.parse(existingWordsStr);
            } catch (e) { }
        }

        let newSign = '';
        try {
            // Pass the video clip to the AI model
            newSign = await this.sl2tService.predictSignFromVideo(file, this.mlUrl);
            console.log(`SL2T Service returned: [${newSign}]`);
        } catch (err) {
            console.error('Failed to get prediction from ML service', err.message);
        }

        // If the model successfully yielded a word, append it to the working array
        if (newSign && newSign !== '(Unclear Sign)' && !newSign.includes('Error')) {
            existingWords.push(newSign);
            console.log(`Appended [${newSign}] to existing words. Current array:`, existingWords);
        } else {
            console.log(`Skipped appending [${newSign}] due to clarity/error logic.`);
        }

        // Format the array of words back into grammatical text
        const formattedSentence = this.sl2tService.applyReverseGrammar(existingWords, language || 'en');

        // Automatically log this transaction in the user's history
        await this.historyService.addEntry(
            userId,
            'Live Camera Capture',
            language || 'en',
            {
                type: 'sl2t',
                words: existingWords,
                formattedText: formattedSentence,
                timestamp: new Date().toISOString(),
            }
        );

        return {
            success: true,
            newSign,
            words: existingWords,
            formattedSentence
        };
    }
}
