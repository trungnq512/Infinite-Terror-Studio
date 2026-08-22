import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BackButtonComponent } from '../../components/back-button/back-button.component';

@Component({
  selector: 'app-general-info',
  standalone: true,
  imports: [CommonModule, BackButtonComponent],
  templateUrl: './general-info.component.html',
})
export class GeneralInfoComponent {}
