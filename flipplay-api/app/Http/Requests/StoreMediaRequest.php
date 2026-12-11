<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreMediaRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255', 'unique:media,title'],
            'type' => ['required', 'string', 'in:Anime,Drama,Manga,Light Novel'],
            'genre' => ['required', 'string', 'max:100'],
            'release_year' => ['required', 'integer', 'min:1950', 'max:2030'],
            'rating' => ['sometimes', 'numeric', 'min:0', 'max:10'],
            'synopsis' => ['nullable', 'string'],
            'cover_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /**
     * Custom validation messages in Bahasa Indonesia.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'Judul media wajib diisi',
            'title.string' => 'Judul media harus berupa teks',
            'title.max' => 'Judul media maksimal 255 karakter',
            'title.unique' => 'Judul media sudah terdaftar di katalog FlipPlay',
            'type.required' => 'Jenis media wajib diisi',
            'type.in' => 'Jenis media harus berupa Anime, Drama, Manga, atau Light Novel',
            'genre.required' => 'Genre media wajib diisi',
            'genre.max' => 'Genre media maksimal 100 karakter',
            'release_year.required' => 'Tahun rilis wajib diisi',
            'release_year.integer' => 'Tahun rilis harus berupa angka bulat',
            'release_year.min' => 'Tahun rilis minimal tahun 1950',
            'release_year.max' => 'Tahun rilis maksimal tahun 2030',
            'rating.numeric' => 'Rating harus berupa angka',
            'rating.min' => 'Rating minimal adalah 0',
            'rating.max' => 'Rating maksimal adalah 10',
            'cover_image.image' => 'File sampul harus berupa gambar yang valid',
            'cover_image.mimes' => 'Format gambar sampul harus berupa jpg, jpeg, png, atau webp',
            'cover_image.max' => 'Ukuran gambar sampul maksimal adalah 2MB (2048 KB)',
        ];
    }
}
