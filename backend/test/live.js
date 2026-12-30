// Teste opcional com a API real. Não compra, não cria pedido e não usa credenciais.
import {createObramaxClient} from '../src/services/obramax.js';
const client=createObramaxClient();
const queries=process.argv.slice(2);
for(const query of queries.length?queries:['Cimento CPII E-32 50Kg Campeão','84961','Cimento Votoran 50kg']){
 const result=await client.search(query);
 console.log(JSON.stringify(result,null,2));
 if(result.status==='error') process.exitCode=1;
}
